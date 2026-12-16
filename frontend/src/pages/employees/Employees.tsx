import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { useAuth } from '../../hooks/useAuth';
import { getApiErrorMessage } from '../../services/auth.service';
import { departmentService } from '../../services/department.service';
import {
  employeeService,
  type CreateEmployeePayload,
  type Employee,
  type EmployeeStatus,
  type EmploymentType,
} from '../../services/employee.service';

interface EmployeeFormState {
  firstName: string;
  lastName: string;
  email: string;
  employeeCode: string;
  phone: string;
  jobTitle: string;
  departmentId: string;
  employmentType: EmploymentType;
  status: EmployeeStatus;
  baseSalary: string;
}

const emptyForm: EmployeeFormState = {
  firstName: '',
  lastName: '',
  email: '',
  employeeCode: '',
  phone: '',
  jobTitle: '',
  departmentId: '',
  employmentType: 'FULL_TIME',
  status: 'ACTIVE',
  baseSalary: '0',
};

export function Employees() {
  const { activeOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formState, setFormState] = useState<EmployeeFormState>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);

  const orgId = activeOrganization?.id;

  const employeesQuery = useQuery({
    queryKey: ['employees', orgId, search, statusFilter],
    queryFn: () =>
      employeeService.getAll({
        search: search.trim() || undefined,
        status: (statusFilter || undefined) as EmployeeStatus | undefined,
      }),
    enabled: Boolean(orgId),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', orgId],
    queryFn: () => departmentService.getAll(),
    enabled: Boolean(orgId),
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: CreateEmployeePayload) => {
      if (editingEmployee) {
        return employeeService.update(editingEmployee.id, {
          ...payload,
          departmentId: payload.departmentId || null,
        });
      }
      return employeeService.create(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
      closeModal();
    },
    onError: (error) => {
      setFormError(
        getApiErrorMessage(error, 'Could not save employee record.'),
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => employeeService.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });

  const openCreateModal = () => {
    setEditingEmployee(null);
    setFormState(emptyForm);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (employee: Employee) => {
    setEditingEmployee(employee);
    setFormState({
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email,
      employeeCode: employee.employeeCode,
      phone: employee.phone ?? '',
      jobTitle: employee.jobTitle ?? '',
      departmentId: employee.departmentId ?? '',
      employmentType: employee.employmentType,
      status: employee.status,
      baseSalary: String(employee.baseSalary ?? 0),
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingEmployee(null);
    setFormError(null);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!formState.firstName.trim() || !formState.lastName.trim()) {
      setFormError('First name and last name are required.');
      return;
    }

    if (!formState.email.trim()) {
      setFormError('Email is required.');
      return;
    }

    const salary = Number(formState.baseSalary || 0);
    if (Number.isNaN(salary) || salary < 0) {
      setFormError('Base salary must be a non-negative number.');
      return;
    }

    saveMutation.mutate({
      firstName: formState.firstName.trim(),
      lastName: formState.lastName.trim(),
      email: formState.email.trim(),
      employeeCode: formState.employeeCode.trim() || undefined,
      phone: formState.phone.trim() || undefined,
      jobTitle: formState.jobTitle.trim() || undefined,
      departmentId: formState.departmentId || undefined,
      employmentType: formState.employmentType,
      status: formState.status,
      baseSalary: salary,
    });
  };

  const employees = employeesQuery.data ?? [];
  const departments = departmentsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900">Employees</h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage your organization&apos;s workforce directory.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          <span>Add employee</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-64 flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, code, or title..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="ON_LEAVE">On leave</option>
          <option value="INACTIVE">Inactive</option>
          <option value="TERMINATED">Terminated</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {employeesQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading employees...
          </div>
        ) : employeesQuery.isError ? (
          <div className="p-8 text-center text-sm text-red-600">
            {getApiErrorMessage(
              employeesQuery.error,
              'Failed to load employees.',
            )}
          </div>
        ) : employees.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No employees found. Click &ldquo;Add employee&rdquo; to create your
            first team member.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Role / Title</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {employees.map((employee) => (
                  <tr key={employee.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {employee.firstName} {employee.lastName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {employee.email}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {employee.employeeCode}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {employee.department?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {employee.jobTitle ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {employee.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(employee)}
                          aria-label={`Edit ${employee.firstName} ${employee.lastName}`}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(employee.id)}
                          disabled={deleteMutation.isPending}
                          aria-label={`Delete ${employee.firstName} ${employee.lastName}`}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingEmployee ? 'Edit employee' : 'Add employee'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    First name
                  </label>
                  <input
                    type="text"
                    value={formState.firstName}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, firstName: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Last name
                  </label>
                  <input
                    type="text"
                    value={formState.lastName}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, lastName: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Email
                  </label>
                  <input
                    type="email"
                    value={formState.email}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, email: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Employee code
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-generated if blank"
                    value={formState.employeeCode}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        employeeCode: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Job title
                  </label>
                  <input
                    type="text"
                    value={formState.jobTitle}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, jobTitle: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Department
                  </label>
                  <select
                    value={formState.departmentId}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        departmentId: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="">Unassigned</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Type
                  </label>
                  <select
                    value={formState.employmentType}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        employmentType: e.target.value as EmploymentType,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="FULL_TIME">Full time</option>
                    <option value="PART_TIME">Part time</option>
                    <option value="CONTRACT">Contract</option>
                    <option value="INTERN">Intern</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Status
                  </label>
                  <select
                    value={formState.status}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        status: e.target.value as EmployeeStatus,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="ON_LEAVE">On leave</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="TERMINATED">Terminated</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Base salary
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formState.baseSalary}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        baseSalary: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {saveMutation.isPending
                    ? 'Saving...'
                    : editingEmployee
                      ? 'Save changes'
                      : 'Create employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
