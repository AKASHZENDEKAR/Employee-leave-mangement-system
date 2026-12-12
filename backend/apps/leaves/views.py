import django_filters
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import LeaveRequest
from .permissions import IsEmployee, IsManager
from .serializers import LeaveRequestSerializer, LeaveReviewSerializer

User = get_user_model()


class LeaveRequestFilter(django_filters.FilterSet):
    status = django_filters.ChoiceFilter(
        field_name="status",
        choices=LeaveRequest.Status.choices,
    )
    leave_type = django_filters.ChoiceFilter(
        field_name="leave_type",
        choices=LeaveRequest.LeaveType.choices,
    )
    employee = django_filters.NumberFilter(field_name="employee_id")

    class Meta:
        model = LeaveRequest
        fields = ["status", "leave_type", "employee"]


class LeaveRequestViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """Leave management API for employees and managers."""

    serializer_class = LeaveRequestSerializer
    filterset_class = LeaveRequestFilter
    search_fields = [
        "employee__username",
        "employee__first_name",
        "employee__last_name",
        "employee__email",
        "reason",
    ]
    ordering_fields = ["created_at", "start_date", "end_date", "status"]
    ordering = ["-created_at"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return LeaveRequest.objects.none()

        user = self.request.user
        if not user.is_authenticated:
            return LeaveRequest.objects.none()

        queryset = LeaveRequest.objects.select_related("employee", "reviewed_by")
        if user.role == user.Role.MANAGER:
            return queryset
        return queryset.filter(employee=user)

    def get_permissions(self):
        if self.action in ("create", "cancel"):
            return [IsAuthenticated(), IsEmployee()]
        if self.action in ("approve", "reject"):
            return [IsAuthenticated(), IsManager()]
        return [IsAuthenticated()]

    def create(self, request, *args, **kwargs):
        # Lock the employee row first so concurrent requests cannot race past the annual limit.
        with transaction.atomic():
            User.objects.select_for_update().filter(pk=request.user.pk).exists()
            return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        serializer.save(employee=self.request.user)

    def _lock_leave_for_update(self, pk):
        """
        Lock the owning employee first (same lock order as create) and then the leave row.
        Do not select_related('reviewed_by') because PostgreSQL rejects FOR UPDATE on OUTER JOINs.
        """
        try:
            leave_pk = int(pk)
        except (TypeError, ValueError):
            return None

        employee_id = (
            LeaveRequest.objects.filter(pk=leave_pk)
            .values_list("employee_id", flat=True)
            .first()
        )
        if employee_id is None:
            return None

        User.objects.select_for_update().filter(pk=employee_id).exists()
        return (
            LeaveRequest.objects.select_for_update()
            .select_related("employee")
            .filter(pk=leave_pk)
            .first()
        )

    def _serialize_leave(self, leave, request) -> Response:
        serializer = LeaveRequestSerializer(leave, context={"request": request})
        return Response(serializer.data, status=status.HTTP_200_OK)

    @extend_schema(request=None, responses={200: LeaveRequestSerializer})
    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        with transaction.atomic():
            leave = self._lock_leave_for_update(pk)
            if leave is None:
                return Response(
                    {"detail": "Leave request not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if leave.employee_id != request.user.id:
                return Response(
                    {"detail": "You can only cancel your own leave request."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            if leave.status != LeaveRequest.Status.PENDING:
                return Response(
                    {"detail": "Only pending leave requests can be cancelled."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            leave.status = LeaveRequest.Status.CANCELLED
            leave.save(update_fields=["status", "updated_at"])

        return self._serialize_leave(leave, request)

    def _review_leave(self, request, pk, target_status: str) -> Response:
        review_serializer = LeaveReviewSerializer(data=request.data)
        review_serializer.is_valid(raise_exception=True)
        manager_comment = review_serializer.validated_data["manager_comment"]

        if target_status == LeaveRequest.Status.REJECTED and not manager_comment:
            return Response(
                {
                    "manager_comment": [
                        "A manager comment is required when rejecting a leave request."
                    ]
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        action_verb = "approved" if target_status == LeaveRequest.Status.APPROVED else "rejected"

        with transaction.atomic():
            leave = self._lock_leave_for_update(pk)
            if leave is None:
                return Response(
                    {"detail": "Leave request not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if leave.status != LeaveRequest.Status.PENDING:
                return Response(
                    {"detail": f"Only pending leave requests can be {action_verb}."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if target_status == LeaveRequest.Status.APPROVED and LeaveRequest.has_approved_overlap(
                employee=leave.employee,
                start_date=leave.start_date,
                end_date=leave.end_date,
                exclude_pk=leave.pk,
            ):
                return Response(
                    {"detail": "This leave request overlaps with an existing approved leave."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            leave.status = target_status
            leave.reviewed_by = request.user
            leave.reviewed_at = timezone.now()
            leave.manager_comment = manager_comment
            leave.save(
                update_fields=[
                    "status",
                    "reviewed_by",
                    "reviewed_at",
                    "manager_comment",
                    "updated_at",
                ]
            )

        return self._serialize_leave(leave, request)

    @extend_schema(request=LeaveReviewSerializer, responses={200: LeaveRequestSerializer})
    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        return self._review_leave(request, pk, LeaveRequest.Status.APPROVED)

    @extend_schema(request=LeaveReviewSerializer, responses={200: LeaveRequestSerializer})
    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        return self._review_leave(request, pk, LeaveRequest.Status.REJECTED)
