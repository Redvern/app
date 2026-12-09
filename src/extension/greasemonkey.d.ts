interface GMResponse {
  status: number;
  statusText: string;
  responseHeaders?: string;
  response: ArrayBuffer;
}
interface GMRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  data?: string;
  responseType: "arraybuffer";
  anonymous: boolean;
  onload(response: GMResponse): void;
  onerror(): void;
  ontimeout(): void;
}
declare function GM_xmlhttpRequest(details: GMRequest): {
  abort(): void;
};
declare function GM_getValue(key: string): unknown;
declare function GM_setValue(key: string, value: unknown): void;
