from datetime import date, timedelta

from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User
from .models import LeaveRequest


class LeaveRequestAPITests(APITestCase):
    def setUp(self):
        self.employee = User.objects.create_user(
            username="test_employee",
            email="employee@test.com",
            first_name="Test",
            last_name="Employee",
            password="TestPassword123!",
            role=User.Role.EMPLOYEE,
        )
        self.other_employee = User.objects.create_user(
            username="other_employee",
            email="other@test.com",
            password="TestPassword123!",
            role=User.Role.EMPLOYEE,
        )
        self.manager = User.objects.create_user(
            username="test_manager",
            email="manager@test.com",
            password="TestPassword123!",
            role=User.Role.MANAGER,
        )
        self.leaves_url = "/api/leaves/"

    def future_date(self, days_from_today: int) -> date:
        return timezone.localdate() + timedelta(days=days_from_today)

    def test_unauthenticated_cannot_access_leaves(self):
        response = self.client.get(self.leaves_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_employee_can_create_leave_and_strips_reason(self):
        self.client.force_authenticate(user=self.employee)
        start_date = self.future_date(5)
        end_date = self.future_date(7)

        response = self.client.post(
            self.leaves_url,
            {
                "leave_type": LeaveRequest.LeaveType.CASUAL,
                "start_date": start_date,
                "end_date": end_date,
                "reason": "  Personal work  ",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["total_days"], 3)
        self.assertEqual(response.data["employee_name"], "Test Employee")

        leave = LeaveRequest.objects.get()
        self.assertEqual(leave.employee, self.employee)
        self.assertEqual(leave.reason, "Personal work")
        self.assertEqual(leave.status, LeaveRequest.Status.PENDING)

    def test_manager_cannot_create_leave(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.leaves_url,
            {
                "leave_type": LeaveRequest.LeaveType.CASUAL,
                "start_date": self.future_date(1),
                "end_date": self.future_date(2),
                "reason": "Manager leave",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_rejects_past_date_invalid_range_and_blank_reason(self):
        self.client.force_authenticate(user=self.employee)

        past = self.client.post(
            self.leaves_url,
            {
                "leave_type": LeaveRequest.LeaveType.SICK,
                "start_date": self.future_date(-1),
                "end_date": self.future_date(1),
                "reason": "Medical visit",
            },
            format="json",
        )
        self.assertEqual(past.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("start_date", past.data)

        bad_range = self.client.post(
            self.leaves_url,
            {
                "leave_type": LeaveRequest.LeaveType.SICK,
                "start_date": self.future_date(5),
                "end_date": self.future_date(3),
                "reason": "Medical visit",
            },
            format="json",
        )
        self.assertEqual(bad_range.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("end_date", bad_range.data)

        blank_reason = self.client.post(
            self.leaves_url,
            {
                "leave_type": LeaveRequest.LeaveType.SICK,
                "start_date": self.future_date(5),
                "end_date": self.future_date(6),
                "reason": "   ",
            },
            format="json",
        )
        self.assertEqual(blank_reason.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("reason", blank_reason.data)

    def test_annual_leave_limit_20_days_per_year_and_non_annual_exempt(self):
        self.client.force_authenticate(user=self.employee)

        # Create an 18-day pending annual leave far in the future within the same year
        next_year = timezone.localdate().year + 1
        LeaveRequest.objects.create(
            employee=self.employee,
            leave_type=LeaveRequest.LeaveType.ANNUAL,
            start_date=date(next_year, 1, 5),
            end_date=date(next_year, 1, 22),  # 18 days
            reason="Long holiday",
        )

        # Adding 3 more annual days (total 21) fails
        over_limit = self.client.post(
            self.leaves_url,
            {
                "leave_type": LeaveRequest.LeaveType.ANNUAL,
                "start_date": date(next_year, 2, 1),
                "end_date": date(next_year, 2, 3),  # 3 days
                "reason": "Extra annual days",
            },
            format="json",
        )
        self.assertEqual(over_limit.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("leave_type", over_limit.data)

        # Adding 2 more annual days (total 20) succeeds
        within_limit = self.client.post(
            self.leaves_url,
            {
                "leave_type": LeaveRequest.LeaveType.ANNUAL,
                "start_date": date(next_year, 2, 1),
                "end_date": date(next_year, 2, 2),  # 2 days
                "reason": "Exact limit",
            },
            format="json",
        )
        self.assertEqual(within_limit.status_code, status.HTTP_201_CREATED)

        # Sick leave does NOT count against the 20-day annual limit
        sick_leave = self.client.post(
            self.leaves_url,
            {
                "leave_type": LeaveRequest.LeaveType.SICK,
                "start_date": date(next_year, 3, 1),
                "end_date": date(next_year, 3, 5),
                "reason": "Flu recovery",
            },
            format="json",
        )
        self.assertEqual(sick_leave.status_code, status.HTTP_201_CREATED)

    def test_employee_can_only_see_own_leaves(self):
        LeaveRequest.objects.create(
            employee=self.employee,
            leave_type=LeaveRequest.LeaveType.CASUAL,
            start_date=self.future_date(5),
            end_date=self.future_date(6),
            reason="My leave",
        )
        other_leave = LeaveRequest.objects.create(
            employee=self.other_employee,
            leave_type=LeaveRequest.LeaveType.SICK,
            start_date=self.future_date(8),
            end_date=self.future_date(9),
            reason="Other leave",
        )

        self.client.force_authenticate(user=self.employee)
        response = self.client.get(self.leaves_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 1)

        detail_response = self.client.get(f"{self.leaves_url}{other_leave.id}/")
        self.assertEqual(detail_response.status_code, status.HTTP_404_NOT_FOUND)

    def test_manager_can_see_and_search_all_leaves(self):
        LeaveRequest.objects.create(
            employee=self.employee,
            leave_type=LeaveRequest.LeaveType.CASUAL,
            start_date=self.future_date(5),
            end_date=self.future_date(6),
            reason="Employee one",
        )
        LeaveRequest.objects.create(
            employee=self.other_employee,
            leave_type=LeaveRequest.LeaveType.SICK,
            start_date=self.future_date(8),
            end_date=self.future_date(9),
            reason="Employee two",
        )

        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.leaves_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 2)

        filtered = self.client.get(f"{self.leaves_url}?search=other_employee")
        self.assertEqual(filtered.status_code, status.HTTP_200_OK)
        self.assertEqual(len(filtered.data["results"]), 1)

    def test_manager_can_approve_and_reject_pending_leave(self):
        leave = LeaveRequest.objects.create(
            employee=self.employee,
            leave_type=LeaveRequest.LeaveType.CASUAL,
            start_date=self.future_date(5),
            end_date=self.future_date(7),
            reason="Vacation",
        )
        second = LeaveRequest.objects.create(
            employee=self.employee,
            leave_type=LeaveRequest.LeaveType.CASUAL,
            start_date=self.future_date(10),
            end_date=self.future_date(11),
            reason="Family event",
        )

        self.client.force_authenticate(user=self.manager)

        approve_resp = self.client.post(
            f"/api/leaves/{leave.id}/approve/",
            {"manager_comment": "  Approved  "},
            format="json",
        )
        self.assertEqual(approve_resp.status_code, status.HTTP_200_OK)
        leave.refresh_from_db()
        self.assertEqual(leave.status, LeaveRequest.Status.APPROVED)
        self.assertEqual(leave.reviewed_by, self.manager)
        self.assertEqual(leave.manager_comment, "Approved")

        # Re-approving non-pending request fails
        re_approve = self.client.post(
            f"/api/leaves/{leave.id}/approve/",
            {},
            format="json",
        )
        self.assertEqual(re_approve.status_code, status.HTTP_400_BAD_REQUEST)

        # Rejecting without a manager comment fails
        empty_reject = self.client.post(
            f"/api/leaves/{second.id}/reject/",
            {"manager_comment": "   "},
            format="json",
        )
        self.assertEqual(empty_reject.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("manager_comment", empty_reject.data)

        reject_resp = self.client.post(
            f"/api/leaves/{second.id}/reject/",
            {"manager_comment": "Not approved"},
            format="json",
        )
        self.assertEqual(reject_resp.status_code, status.HTTP_200_OK)
        second.refresh_from_db()
        self.assertEqual(second.status, LeaveRequest.Status.REJECTED)

        # Non-numeric leave ID returns 404 rather than 500
        self.assertEqual(
            self.client.post(
                "/api/leaves/invalid-id/approve/",
                {},
                format="json",
            ).status_code,
            status.HTTP_404_NOT_FOUND,
        )

    def test_employee_cannot_approve_or_cancel_others_or_approved_leave(self):
        leave = LeaveRequest.objects.create(
            employee=self.employee,
            leave_type=LeaveRequest.LeaveType.CASUAL,
            start_date=self.future_date(5),
            end_date=self.future_date(7),
            reason="Vacation",
        )
        other_leave = LeaveRequest.objects.create(
            employee=self.other_employee,
            leave_type=LeaveRequest.LeaveType.CASUAL,
            start_date=self.future_date(9),
            end_date=self.future_date(10),
            reason="Other vacation",
        )

        self.client.force_authenticate(user=self.employee)

        self.assertEqual(
            self.client.post(f"/api/leaves/{leave.id}/approve/", {}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(f"/api/leaves/{other_leave.id}/cancel/").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(f"/api/leaves/{leave.id}/cancel/").status_code,
            status.HTTP_200_OK,
        )
        leave.refresh_from_db()
        self.assertEqual(leave.status, LeaveRequest.Status.CANCELLED)

        # Cannot cancel non-pending leave
        self.assertEqual(
            self.client.post(f"/api/leaves/{leave.id}/cancel/").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_overlapping_approved_leave_is_rejected_on_create_and_approve(self):
        LeaveRequest.objects.create(
            employee=self.employee,
            leave_type=LeaveRequest.LeaveType.CASUAL,
            start_date=self.future_date(10),
            end_date=self.future_date(15),
            reason="Existing approved leave",
            status=LeaveRequest.Status.APPROVED,
        )

        # Create overlapping request is rejected
        self.client.force_authenticate(user=self.employee)
        create_overlap = self.client.post(
            self.leaves_url,
            {
                "leave_type": LeaveRequest.LeaveType.SICK,
                "start_date": self.future_date(12),
                "end_date": self.future_date(14),
                "reason": "Overlap create",
            },
            format="json",
        )
        self.assertEqual(create_overlap.status_code, status.HTTP_400_BAD_REQUEST)

        # Pre-existing pending overlap cannot be approved by manager
        pending_leave = LeaveRequest.objects.create(
            employee=self.employee,
            leave_type=LeaveRequest.LeaveType.SICK,
            start_date=self.future_date(12),
            end_date=self.future_date(14),
            reason="Overlapping leave",
            status=LeaveRequest.Status.PENDING,
        )
        self.client.force_authenticate(user=self.manager)
        approve_overlap = self.client.post(
            f"/api/leaves/{pending_leave.id}/approve/",
            {},
            format="json",
        )
        self.assertEqual(approve_overlap.status_code, status.HTTP_400_BAD_REQUEST)
        pending_leave.refresh_from_db()
        self.assertEqual(pending_leave.status, LeaveRequest.Status.PENDING)
