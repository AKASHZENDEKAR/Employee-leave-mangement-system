from rest_framework import serializers


class EmployeeDashboardSerializer(serializers.Serializer):
    remaining_annual_leave_days = serializers.IntegerField()
    used_annual_leave_days = serializers.IntegerField()
    approved_leave_requests = serializers.IntegerField()
    pending_leave_requests = serializers.IntegerField()


class ManagerDashboardSerializer(serializers.Serializer):
    pending_requests = serializers.IntegerField()
    approved_today = serializers.IntegerField()
    total_employees = serializers.IntegerField()


class EmployeeLeaveStatItemSerializer(serializers.Serializer):
    employee_id = serializers.IntegerField()
    employee_name = serializers.CharField()
    username = serializers.CharField()
    email = serializers.EmailField()
    remaining_leave_days = serializers.IntegerField()
    used_leave_days = serializers.IntegerField()
    approved_requests = serializers.IntegerField()
    pending_requests = serializers.IntegerField()
    rejected_requests = serializers.IntegerField()
    cancelled_requests = serializers.IntegerField()


class EmployeeLeaveStatisticsResponseSerializer(serializers.Serializer):
    count = serializers.IntegerField()
    results = EmployeeLeaveStatItemSerializer(many=True)
