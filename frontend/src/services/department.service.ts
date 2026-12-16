import { api } from './api';

export interface Department {
  id: string;
  organizationId: string;
  name: string;
  code: string | null;
  description: string | null;
  _count?: {
    employees: number;
  };
}

export interface CreateDepartmentPayload {
  name: string;
  code?: string;
  description?: string;
}

export const departmentService = {
  async getAll(): Promise<Department[]> {
    const { data } = await api.get<Department[]>('/departments');
    return data;
  },

  async create(payload: CreateDepartmentPayload): Promise<Department> {
    const { data } = await api.post<Department>('/departments', payload);
    return data;
  },

  async remove(id: string): Promise<{ message: string; id: string }> {
    const { data } = await api.delete<{ message: string; id: string }>(
      `/departments/${id}`,
    );
    return data;
  },
};
