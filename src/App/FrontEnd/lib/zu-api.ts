const API_BASE_URL = (process.env.ZU_API_URL ?? 'https://salud-universitaria.onrender.com').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}, accessToken?: string): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      credentials: 'include',
    })
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiError(`No se puede contactar la API de ZU en ${new URL(API_BASE_URL).host}. Verifica que el backend esté corriendo.`, 0)
    }
    throw error
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { detail?: string } | null
    throw new ApiError(body?.detail ?? 'La solicitud no se pudo completar.', response.status)
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export async function downloadApiFile(path: string, filename: string, accessToken?: string): Promise<void> {
  const headers = new Headers()
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  
  const response = await fetch(`${API_BASE_URL}${path}`, { credentials: 'include', headers })
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { detail?: string } | null
    throw new ApiError(body?.detail ?? 'No se pudo descargar el reporte.', response.status)
  }

  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}