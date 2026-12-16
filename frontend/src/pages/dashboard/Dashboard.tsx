import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../../hooks/useAuth';
import { departmentService } from '../../services/department.service';
import { employeeService } from '../../services/employee.service';

export function Dashboard() {
  const { activeOrganization } = useAuth();
  const orgId = activeOrganization?.id;

  const employeesQuery = useQuery({
    queryKey: ['employees', orgId, '', ''],
    queryFn: () => employeeService.getAll(),
    enabled: Boolean(orgId),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', orgId],
    queryFn: () => departmentService.getAll(),
    enabled: Boolean(orgId),
  });

  const employees = employeesQuery.data ?? [];
  const departments = departmentsQuery.data ?? [];
  const activeEmployees = employees.filter((e) => e.status === 'ACTIVE').length;
  const onLeaveEmployees = employees.filter(
    (e) => e.status === 'ON_LEAVE',
  ).length;

  const stats = [
    {
      label: 'Total Employees',
      value: employeesQuery.isLoading ? '—' : String(employees.length),
    },
    {
      label: 'Active Workforce',
      value: employeesQuery.isLoading ? '—' : String(activeEmployees),
    },
    {
      label: 'On Leave',
      value: employeesQuery.isLoading ? '—' : String(onLeaveEmployees),
    },
    {
      label: 'Departments',
      value: departmentsQuery.isLoading ? '—' : String(departments.length),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-slate-900">Dashboard</h2>
        <p className="mt-1 text-sm text-slate-500">
          Overview of attendance, employees, and organization activity
          {activeOrganization ? ` for ${activeOrganization.name}` : ''}.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <p className="text-sm text-slate-500">{stat.label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {stat.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
