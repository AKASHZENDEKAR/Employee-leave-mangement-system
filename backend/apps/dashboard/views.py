from collections import defaultdict
from datetime import date

from django.db.models import Count, Q
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.leaves.models import (
    ANNUAL_LEAVE_YEARLY_LIMIT,
    LeaveRequest,
    calculate_days_in_year,
)
from apps.leaves.permissions import IsEmployee, IsManager

from .serializers import (
    EmployeeDashboardSerializer,
    EmployeeLeaveStatisticsResponseSerializer,
    ManagerDashboardSerializer,
)


def _calculate_used_annual_days_for_year(leaves_queryset, year: int) -> int:
    year_start = date(year, 1, 1)
    year_end = date(year, 12, 31)
    annual_leaves = leaves_queryset.filter(
        status=LeaveRequest.Status.APPROVED,
        leave_type=LeaveRequest.LeaveType.ANNUAL,
        start_date__lte=year_end,
        end_date__gte=year_start,
    ).only("start_date", "end_date")

    return sum(
        calculate_days_in_year(leave.start_date, leave.end_date, year)
        for leave in annual_leaves
    )


class EmployeeDashboardView(APIView):
    """Employee dashboard statistics for the current calendar year."""

    permission_classes = [IsAuthenticated, IsEmployee]

    @extend_schema(responses=EmployeeDashboardSerializer)
    def get(self, request):
        current_year = timezone.localdate().year
        leaves = LeaveRequest.objects.filter(employee=request.user)

        counts = leaves.aggregate(
            approved_leave_requests=Count(
                "id",
                filter=Q(status=LeaveRequest.Status.APPROVED),
            ),
            pending_leave_requests=Count(
                "id",
                filter=Q(status=LeaveRequest.Status.PENDING),
            ),
        )

        used_annual_leave_days = _calculate_used_annual_days_for_year(
            leaves,
            current_year,
        )
        remaining_annual_leave_days = max(
            ANNUAL_LEAVE_YEARLY_LIMIT - used_annual_leave_days,
            0,
        )

        payload = {
            "remaining_annual_leave_days": remaining_annual_leave_days,
            "used_annual_leave_days": used_annual_leave_days,
            "approved_leave_requests": counts["approved_leave_requests"],
            "pending_leave_requests": counts["pending_leave_requests"],
        }
        return Response(EmployeeDashboardSerializer(payload).data)


class ManagerDashboardView(APIView):
    """Manager dashboard statistics."""

    permission_classes = [IsAuthenticated, IsManager]

    @extend_schema(responses=ManagerDashboardSerializer)
    def get(self, request):
        today = timezone.localdate()

        leave_counts = LeaveRequest.objects.aggregate(
            pending_requests=Count(
                "id",
                filter=Q(status=LeaveRequest.Status.PENDING),
            ),
            approved_today=Count(
                "id",
                filter=Q(
                    status=LeaveRequest.Status.APPROVED,
                    reviewed_at__date=today,
                ),
            ),
        )
        total_employees = User.objects.filter(
            role=User.Role.EMPLOYEE,
            is_active=True,
        ).count()

        payload = {
            "pending_requests": leave_counts["pending_requests"],
            "approved_today": leave_counts["approved_today"],
            "total_employees": total_employees,
        }
        return Response(ManagerDashboardSerializer(payload).data)


class EmployeeLeaveStatisticsView(APIView):
    """Manager-only endpoint returning leave statistics for all active employees."""

    permission_classes = [IsAuthenticated, IsManager]

    @extend_schema(responses=EmployeeLeaveStatisticsResponseSerializer)
    def get(self, request):
        current_year = timezone.localdate().year
        year_start = date(current_year, 1, 1)
        year_end = date(current_year, 12, 31)

        employees = list(
            User.objects.filter(role=User.Role.EMPLOYEE, is_active=True)
            .annotate(
                approved_requests=Count(
                    "leave_requests",
                    filter=Q(leave_requests__status=LeaveRequest.Status.APPROVED),
                ),
                pending_requests=Count(
                    "leave_requests",
                    filter=Q(leave_requests__status=LeaveRequest.Status.PENDING),
                ),
                rejected_requests=Count(
                    "leave_requests",
                    filter=Q(leave_requests__status=LeaveRequest.Status.REJECTED),
                ),
                cancelled_requests=Count(
                    "leave_requests",
                    filter=Q(leave_requests__status=LeaveRequest.Status.CANCELLED),
                ),
            )
            .order_by("first_name", "last_name", "username")
        )

        approved_annual_leaves = LeaveRequest.objects.filter(
            employee__in=employees,
            status=LeaveRequest.Status.APPROVED,
            leave_type=LeaveRequest.LeaveType.ANNUAL,
            start_date__lte=year_end,
            end_date__gte=year_start,
        ).values("employee_id", "start_date", "end_date")

        used_days_by_employee = defaultdict(int)
        for leave in approved_annual_leaves:
            used_days_by_employee[leave["employee_id"]] += calculate_days_in_year(
                leave["start_date"],
                leave["end_date"],
                current_year,
            )

        statistics = []
        for employee in employees:
            used_leave_days = used_days_by_employee[employee.id]
            remaining_leave_days = max(ANNUAL_LEAVE_YEARLY_LIMIT - used_leave_days, 0)
            statistics.append(
                {
                    "employee_id": employee.id,
                    "employee_name": employee.display_name,
                    "username": employee.username,
                    "email": employee.email,
                    "remaining_leave_days": remaining_leave_days,
                    "used_leave_days": used_leave_days,
                    "approved_requests": employee.approved_requests,
                    "pending_requests": employee.pending_requests,
                    "rejected_requests": employee.rejected_requests,
                    "cancelled_requests": employee.cancelled_requests,
                }
            )

        payload = {
            "count": len(statistics),
            "results": statistics,
        }
        return Response(EmployeeLeaveStatisticsResponseSerializer(payload).data)
