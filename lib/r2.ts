import "server-only";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

let client: S3Client | null = null;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var ${name}. See README.md setup.`);
  return value;
}

/**
 * Accepts the bare 32-character account ID or the full S3 endpoint
 * (https://<id>.r2.cloudflarestorage.com), since both are shown in the dashboard.
 */
function accountId(): string {
  const raw = requireEnv("R2_ACCOUNT_ID").trim();
  const match = raw.match(/[0-9a-f]{32}/i);
  if (!match) throw new Error("Missing env var R2_ACCOUNT_ID in the expected form (32-character ID).");
  return match[0].toLowerCase();
}

/** S3-compatible client pointed at Cloudflare R2. */
export function r2(): S3Client {
  if (!client) {
    client = new S3Client({
      region: "auto",
      endpoint: `https://${accountId()}.r2.cloudflarestorage.com`,
      // Bucket in the path, not the hostname; works with every R2 endpoint form.
      forcePathStyle: true,
      credentials: {
        accessKeyId: requireEnv("R2_ACCESS_KEY_ID"),
        secretAccessKey: requireEnv("R2_SECRET_ACCESS_KEY"),
      },
      // Newer AWS SDKs add CRC32 checksum params to presigned URLs by default,
      // which the browser cannot satisfy. Only send them when R2 requires it.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return client;
}

export function bucket(): string {
  return requireEnv("R2_BUCKET");
}

export async function getJson<T>(key: string): Promise<T | null> {
  try {
    const res = await r2().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
    const text = await res.Body!.transformToString();
    return JSON.parse(text) as T;
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

export async function putJson(key: string, data: unknown): Promise<void> {
  await r2().send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      Body: JSON.stringify(data),
      ContentType: "application/json",
    }),
  );
}

export async function deleteKey(key: string): Promise<void> {
  await r2().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}

export async function listKeys(prefix: string): Promise<string[]> {
  const keys: string[] = [];
  let token: string | undefined;
  do {
    const res = await r2().send(
      new ListObjectsV2Command({ Bucket: bucket(), Prefix: prefix, ContinuationToken: token }),
    );
    for (const obj of res.Contents ?? []) if (obj.Key) keys.push(obj.Key);
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return keys;
}

export function isNotFound(err: unknown): boolean {
  const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
  return e?.name === "NoSuchKey" || e?.name === "NotFound" || e?.$metadata?.httpStatusCode === 404;
}
