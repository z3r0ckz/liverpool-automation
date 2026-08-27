import { Page, Response } from '@playwright/test';
import { isNoiseUrl, scoreProductPayload, extractEmbeddedJson, ScoredPayload } from './responsePayloadFinder';

export interface CapturedSearchData {
  url: string;
  source: 'json-response' | 'embedded-html-json';
  payload: ScoredPayload;
}


export class ProductResponseCapture {
  private candidates: CapturedSearchData[] = [];
  private attached = false;

  constructor(private readonly page: Page) {}

  start(): void {
    this.candidates = [];
    this.page.on('response', this.onResponse);
    this.attached = true;
  }

  stop(): void {
    if (this.attached) {
      this.page.off('response', this.onResponse);
      this.attached = false;
    }
  }


  getLatest(): CapturedSearchData {
    if (this.candidates.length === 0) {
      throw new Error(
        'No network response looked like product search data across the whole ' +
        'search → filter → sort flow (checked JSON XHR/fetch responses and ' +
        'JSON/flight payloads embedded in HTML documents, excluding known analytics ' +
        'domains). If Liverpool has changed how this page is built, open DevTools > ' +
        'Network, re-run the flow, and inspect the responses manually, then adjust ' +
        'src/utils/responsePayloadFinder.ts accordingly.'
      );
    }
    return this.candidates[this.candidates.length - 1];
  }

  private readonly onResponse = async (res: Response): Promise<void> => {
    const url = res.url();
    if (isNoiseUrl(url) || res.status() !== 200) return;

    const contentType = res.headers()['content-type'] ?? '';

    try {
      if (contentType.includes('application/json')) {
        const body = await res.json();
        const scored = scoreProductPayload(body);
        if (scored.score >= 2) {
          this.candidates.push({ url, source: 'json-response', payload: scored });
        }
      } else if (contentType.includes('text/html')) {
        const text = await res.text();
        const embedded = extractEmbeddedJson(text);
        if (embedded) {
          const scored = scoreProductPayload(embedded);
          if (scored.score >= 2) {
            this.candidates.push({ url, source: 'embedded-html-json', payload: scored });
          }
        }
      }
    } catch {
      // Response body not readable/parsable (e.g. redirected, binary) — skip it.
    }
  };
}
