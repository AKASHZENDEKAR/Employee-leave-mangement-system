from datetime import date

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models

ANNUAL_LEAVE_YEARLY_LIMIT = 20


def calculate_days_in_year(start_date: date, end_date: date, year: int) -> int:
    """Return inclusive leave days falling within the given calendar year."""
    effective_start = max(start_date, date(year, 1, 1))
    effective_end = min(end_date, date(year, 12, 31))
    if effective_start > effective_end:
        return 0
    return (effective_end - effective_start).days + 1


class LeaveRequest(models.Model):
    class LeaveType(models.TextChoices):
        ANNUAL = "ANNUAL", "Annual"
        SICK = "SICK", "Sick"
        CASUAL = "CASUAL", "Casual"
        OTHER = "OTHER", "Other"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"
        CANCELLED = "CANCELLED", "Cancelled"

    employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="leave_requests",
    )
    leave_type = models.CharField(
        max_length=20,
        choices=LeaveType.choices,
        default=LeaveType.ANNUAL,
    )
    start_date = models.DateField()
    end_date = models.DateField()
    reason = models.TextField(max_length=500)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_leave_requests",
    )
    manager_comment = models.TextField(
        max_length=500,
        blank=True,
        default="",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "leave_requests"
        ordering = ["-created_at"]

    @property
    def total_days(self) -> int:
        if not self.start_date or not self.end_date:
            return 0
        return (self.end_date - self.start_date).days + 1

    @classmethod
    def has_approved_overlap(
        cls,
        employee,
        start_date: date,
        end_date: date,
        exclude_pk=None,
    ) -> bool:
        queryset = cls.objects.filter(
            employee=employee,
            status=cls.Status.APPROVED,
            start_date__lte=end_date,
            end_date__gte=start_date,
        )
        if exclude_pk is not None:
            queryset = queryset.exclude(pk=exclude_pk)
        return queryset.exists()

    def clean(self):
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValidationError({"end_date": "End date cannot be before start date."})

    def __str__(self):
        return f"{self.employee.username} - {self.start_date} to {self.end_date} - {self.status}"
