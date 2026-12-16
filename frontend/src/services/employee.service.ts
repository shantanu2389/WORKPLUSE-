import { api } from './api';

export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN';
export type EmployeeStatus = 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE' | 'TERMINATED';

export interface EmployeeDepartment {
  id: string;
  name: string;
  code: string | null;
}

export interface Employee {
  id: string;
  organizationId: string;
  departmentId: string | null;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  jobTitle: string | null;
  employmentType: EmploymentType;
  status: EmployeeStatus;
  hireDate: string;
  baseSalary: string | number;
  currency: string;
  department: EmployeeDepartment | null;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeQueryParams {
  search?: string;
  departmentId?: string;
  status?: EmployeeStatus;
}

export interface CreateEmployeePayload {
  firstName: string;
  lastName: string;
  email: string;
  employeeCode?: string;
  phone?: string;
  jobTitle?: string;
  departmentId?: string;
  employmentType?: EmploymentType;
  status?: EmployeeStatus;
  hireDate?: string;
  baseSalary?: number;
  currency?: string;
}

export type UpdateEmployeePayload = Partial<
  Omit<CreateEmployeePayload, 'departmentId'>
> & {
  departmentId?: string | null;
};

export const employeeService = {
  async getAll(params?: EmployeeQueryParams): Promise<Employee[]> {
    const { data } = await api.get<Employee[]>('/employees', { params });
    return data;
  },

  async getById(id: string): Promise<Employee> {
    const { data } = await api.get<Employee>(`/employees/${id}`);
    return data;
  },

  async create(payload: CreateEmployeePayload): Promise<Employee> {
    const { data } = await api.post<Employee>('/employees', payload);
    return data;
  },

  async update(id: string, payload: UpdateEmployeePayload): Promise<Employee> {
    const { data } = await api.patch<Employee>(`/employees/${id}`, payload);
    return data;
  },

  async remove(id: string): Promise<{ message: string; id: string }> {
    const { data } = await api.delete<{ message: string; id: string }>(
      `/employees/${id}`,
    );
    return data;
  },
};
