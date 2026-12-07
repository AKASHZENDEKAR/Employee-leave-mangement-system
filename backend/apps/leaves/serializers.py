from datetime import date

from django.utils import timezone
from rest_framework import serializers

from .models import (
    ANNUAL_LEAVE_YEARLY_LIMIT,
    LeaveRequest,
    calculate_days_in_year,
)


class LeaveRequestSerializer(serializers.ModelSerializer):
    """Serializer for creating and viewing employee leave requests."""

    employee_name = serializers.SerializerMethodField()
    reviewed_by_name = serializers.SerializerMethodField()
    total_days = serializers.IntegerField(read_only=True)

    class Meta:
        model = LeaveRequest
        fields = [
            "id",
            "employee",
            "employee_name",
            "leave_type",
            "start_date",
            "end_date",
            "total_days",
            "reason",
            "status",
            "reviewed_by",
            "reviewed_by_name",
            "manager_comment",
            "reviewed_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "employee",
            "employee_name",
            "total_days",
            "status",
            "reviewed_by",
            "reviewed_by_name",
            "manager_comment",
            "reviewed_at",
            "created_at",
            "updated_at",
        ]

    def get_employee_name(self, obj) -> str:
        return obj.employee.display_name

    def get_reviewed_by_name(self, obj) -> str | None:
        if not obj.reviewed_by:
            return None
        return obj.reviewed_by.display_name

    def validate_reason(self, value: str) -> str:
        reason = value.strip()
        if not reason:
            raise serializers.ValidationError("Reason cannot be blank.")
        if len(reason) > 500:
            raise serializers.ValidationError("Reason cannot exceed 500 characters.")
        return reason

    def _validate_annual_leave_limit(
        self,
        employee,
        start_date: date,
        end_date: date,
        instance=None,
    ) -> None:
        existing_annual_leaves = (
            LeaveRequest.objects.filter(
                employee=employee,
                leave_type=LeaveRequest.LeaveType.ANNUAL,
                start_date__lte=date(end_date.year, 12, 31),
                end_date__gte=date(start_date.year, 1, 1),
            )
            .exclude(
                status__in=[
                    LeaveRequest.Status.REJECTED,
                    LeaveRequest.Status.CANCELLED,
                ]
            )
        )
        if instance is not None:
            existing_annual_leaves = existing_annual_leaves.exclude(pk=instance.pk)

        existing_list = list(existing_annual_leaves.only("start_date", "end_date"))

        for year in range(start_date.year, end_date.year + 1):
            requested_days = calculate_days_in_year(start_date, end_date, year)
            if requested_days == 0:
                continue

            used_days = sum(
                calculate_days_in_year(leave.start_date, leave.end_date, year)
                for leave in existing_list
            )
            if used_days + requested_days > ANNUAL_LEAVE_YEARLY_LIMIT:
                remaining_days = max(ANNUAL_LEAVE_YEARLY_LIMIT - used_days, 0)
                raise serializers.ValidationError(
                    {
                        "leave_type": (
                            f"Annual leave limit is {ANNUAL_LEAVE_YEARLY_LIMIT} days per "
                            f"calendar year. For {year}, you have "
                            f"{remaining_days} day(s) available."
                        )
                    }
                )

    def validate(self, attrs):
        start_date = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end_date = attrs.get("end_date", getattr(self.instance, "end_date", None))
        leave_type = attrs.get(
            "leave_type",
            getattr(self.instance, "leave_type", LeaveRequest.LeaveType.ANNUAL),
        )
        today = timezone.localdate()

        if start_date and start_date < today:
            raise serializers.ValidationError(
                {"start_date": "Leave cannot be applied for a past date."}
            )

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError(
                {"end_date": "End date cannot be before start date."}
            )

        if not start_date or not end_date:
            return attrs

        employee = self.context["request"].user
        instance_pk = self.instance.pk if self.instance else None

        if leave_type == LeaveRequest.LeaveType.ANNUAL:
            self._validate_annual_leave_limit(
                employee=employee,
                start_date=start_date,
                end_date=end_date,
                instance=self.instance,
            )

        if LeaveRequest.has_approved_overlap(
            employee=employee,
            start_date=start_date,
            end_date=end_date,
            exclude_pk=instance_pk,
        ):
            raise serializers.ValidationError(
                {"start_date": "The requested dates overlap with an existing approved leave."}
            )

        return attrs


class LeaveReviewSerializer(serializers.Serializer):
    """Serializer used by managers when approving or rejecting leave."""

    manager_comment = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=500,
    )

    def validate_manager_comment(self, value: str) -> str:
        return value.strip()
