import Service from '@ember/service';
import { Fetch, RequestManager } from '@warp-drive/core';

import { API_BASE_URL } from 'taskflow/constants/api';

import type {
  EntityMap,
  EntityId,
  ResourceName,
  CreatePayload,
  UpdatePayload,
} from 'taskflow/types/entities';

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export type QueryParams = Record<string, string | number | boolean>;

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number | null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export default class ApiService extends Service {
  requestManager = new RequestManager().use([Fetch]);

  private buildUrl(
    resource: ResourceName,
    id?: EntityId,
    params?: QueryParams,
  ): string {
    const path = id ? `${resource}/${encodeURIComponent(id)}` : resource;

    const url = new URL(`${API_BASE_URL}/${path}`);

    if (params) {
      for (const [key, value] of Object.entries(params)) {
        url.searchParams.set(key, String(value));
      }
    }

    return url.toString();
  }

  private async request<T>(
    url: string,
    method: HttpMethod = 'GET',
    body?: object,
  ): Promise<T> {
    const headers = new Headers({
      Accept: 'application/json',
    });

    if (body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }

    try {
      const response = await this.requestManager.request<T>({
        url,
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });

      return response.content;
    } catch (error: unknown) {
      const status =
        typeof error === 'object' &&
        error !== null &&
        'status' in error &&
        typeof error.status === 'number'
          ? error.status
          : null;

      throw new ApiError(`API request failed: ${method} ${url}`, status);
    }
  }

  findAll<K extends ResourceName>(
    resource: K,
    params?: QueryParams,
  ): Promise<EntityMap[K][]> {
    return this.request<EntityMap[K][]>(
      this.buildUrl(resource, undefined, params),
    );
  }

  findRecord<K extends ResourceName>(
    resource: K,
    id: EntityId,
  ): Promise<EntityMap[K]> {
    return this.request<EntityMap[K]>(this.buildUrl(resource, id));
  }

  createRecord<K extends ResourceName>(
    resource: K,
    payload: CreatePayload<K>,
  ): Promise<EntityMap[K]> {
    return this.request<EntityMap[K]>(this.buildUrl(resource), 'POST', {
      ...payload,
      id: crypto.randomUUID(),
    });
  }

  updateRecord<K extends ResourceName>(
    resource: K,
    id: EntityId,
    payload: UpdatePayload<K>,
  ): Promise<EntityMap[K]> {
    return this.request<EntityMap[K]>(
      this.buildUrl(resource, id),
      'PATCH',
      payload,
    );
  }

  async deleteRecord<K extends ResourceName>(
    resource: K,
    id: EntityId,
  ): Promise<void> {
    await this.request<unknown>(this.buildUrl(resource, id), 'DELETE');
  }
}

declare module '@ember/service' {
  interface Registry {
    api: ApiService;
  }
}
