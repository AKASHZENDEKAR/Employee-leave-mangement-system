from datetime import date, timedelta

from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.leaves.models import LeaveRequest


class DashboardAPITests(APITestCase):
    def setUp(self):
        self.employee = User.objects.create_user(
            username="emp1",
            email="emp1@test.com",
            first_name="Emp",
            last_name="One",
            password="TestPassword123!",
            role=User.Role.EMPLOYEE,
        )
        self.manager = User.objects.create_user(
            username="mgr1",
            email="mgr1@test.com",
            password="TestPassword123!",
            role=User.Role.MANAGER,
        )
        self.employee_dashboard_url = reverse("employee-dashboard")
        self.manager_dashboard_url = reverse("manager-dashboard")
        self.employee_stats_url = reverse("employee-leave-statistics")

    def test_employee_dashboard_counts_annual_leave_days_accurately(self):
        current_year = timezone.localdate().year

        # 5-day approved ANNUAL leave in current year
        LeaveRequest.objects.create(
            employee=self.employee,
            leave_type=LeaveRequest.LeaveType.ANNUAL,
            start_date=date(current_year, 5, 1),
            end_date=date(current_year, 5, 5),
            reason="Spring break",
            status=LeaveRequest.Status.APPROVED,
            reviewed_by=self.manager,
            reviewed_at=timezone.now(),
        )
        # 3-day approved SICK leave (should NOT reduce annual leave days)
        LeaveRequest.objects.create(
            employee=self.employee,
            leave_type=LeaveRequest.LeaveType.SICK,
            start_date=date(current_year, 6, 1),
            end_date=date(current_year, 6, 3),
            reason="Medical rest",
            status=LeaveRequest.Status.APPROVED,
            reviewed_by=self.manager,
            reviewed_at=timezone.now(),
        )
        # 4-day pending ANNUAL leave (not yet used)
        LeaveRequest.objects.create(
            employee=self.employee,
            leave_type=LeaveRequest.LeaveType.ANNUAL,
            start_date=date(current_year, 7, 1),
            end_date=date(current_year, 7, 4),
            reason="Summer trip",
            status=LeaveRequest.Status.PENDING,
        )

        self.client.force_authenticate(user=self.employee)
        response = self.client.get(self.employee_dashboard_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["used_annual_leave_days"], 5)
        self.assertEqual(response.data["remaining_annual_leave_days"], 15)
        self.assertEqual(response.data["approved_leave_requests"], 2)
        self.assertEqual(response.data["pending_leave_requests"], 1)

        # Employee cannot access manager dashboard or statistics
        self.assertEqual(
            self.client.get(self.manager_dashboard_url).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(self.employee_stats_url).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_manager_dashboard_and_statistics(self):
        today = timezone.localdate()
        current_year = today.year

        LeaveRequest.objects.create(
            employee=self.employee,
            leave_type=LeaveRequest.LeaveType.ANNUAL,
            start_date=date(current_year, 8, 10),
            end_date=date(current_year, 8, 13),  # 4 days
            reason="Annual holiday",
            status=LeaveRequest.Status.APPROVED,
            reviewed_by=self.manager,
            reviewed_at=timezone.now(),
        )
        LeaveRequest.objects.create(
            employee=self.employee,
            leave_type=LeaveRequest.LeaveType.CASUAL,
            start_date=today + timedelta(days=5),
            end_date=today + timedelta(days=5),
            reason="Personal errand",
            status=LeaveRequest.Status.PENDING,
        )

        self.client.force_authenticate(user=self.manager)

        # Manager cannot call employee-only dashboard
        self.assertEqual(
            self.client.get(self.employee_dashboard_url).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        mgr_response = self.client.get(self.manager_dashboard_url)
        self.assertEqual(mgr_response.status_code, status.HTTP_200_OK)
        self.assertEqual(mgr_response.data["pending_requests"], 1)
        self.assertEqual(mgr_response.data["approved_today"], 1)
        self.assertEqual(mgr_response.data["total_employees"], 1)

        stats_response = self.client.get(self.employee_stats_url)
        self.assertEqual(stats_response.status_code, status.HTTP_200_OK)
        self.assertEqual(stats_response.data["count"], 1)
        emp_stats = stats_response.data["results"][0]
        self.assertEqual(emp_stats["employee_name"], "Emp One")
        self.assertEqual(emp_stats["used_leave_days"], 4)
        self.assertEqual(emp_stats["remaining_leave_days"], 16)
        self.assertEqual(emp_stats["approved_requests"], 1)
        self.assertEqual(emp_stats["pending_requests"], 1)
