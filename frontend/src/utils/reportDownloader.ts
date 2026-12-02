import { apiClient } from '../api/client';

export type ReportFormat = 'csv' | 'xlsx' | 'pdf';

export interface ReportDownloadParams {
  format?: ReportFormat;
  period?: 'day' | 'week' | 'month';
  start_date?: string;
  end_date?: string;
  vendor_id?: string;
  product_id?: string;
  forecast_horizon_days?: number;
  historical_window_days?: number;
  observation_window_days?: number;
  k?: number;
  train_ratio?: number;
  [key: string]: any;
}

export async function downloadReport(
  endpoint: string,
  params: ReportDownloadParams = {},
  defaultFilename: string = 'shopsense_report.csv'
): Promise<void> {
  const queryParams = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      queryParams.append(key, String(val));
    }
  });

  const url = `${endpoint}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
  const response = await apiClient.get(url, { responseType: 'blob' });

  // Extract filename from Content-Disposition header if provided
  let filename = defaultFilename;
  const disposition = response.headers['content-disposition'] as string | undefined;
  if (disposition && typeof disposition === 'string' && disposition.includes('filename=')) {
    const match = disposition.match(/filename="?([^";]+)"?/);
    if (match && match[1]) {
      filename = match[1];
    }
  }

  // Trigger browser download via DOM anchor
  const contentType = response.headers['content-type'] as string | undefined;
  const blob = new Blob([response.data], { type: contentType || undefined });
  const downloadUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(downloadUrl);
}
