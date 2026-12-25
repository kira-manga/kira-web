import { unstable_cache } from 'next/cache';
import { connection } from 'next/server';
import { cache } from 'react';

import type { LocalizedCopy } from '@/content/types';
import { fetchTutorialJson, TutorialTransportFailure, type TutorialTransportFailureKind } from './server-tutorial-transport';
import {
  isValidTutorialSlug,
  tutorialCacheKey,
  tutorialRequestPath,
  type TutorialRequest,
} from './tutorial-cache-key';

export { isValidTutorialSlug, MAX_TUTORIAL_SLUG_LENGTH, TUTORIAL_SLUG_PATTERN } from './tutorial-cache-key';

export interface TutorialCategory {
  id: string;
  slug: string;
  label: LocalizedCopy;
  iconCode: 'book' | 'search' | 'download' | 'settings';
  position: number;
  revision: number;
}

export interface TutorialMediaAsset {
  id: string;
  url: string;
  contentType: 'image/jpeg' | 'image/png';
  width: number;
  height: number;
  sha256: string;
}

export interface TutorialMediaSlot {
  default: TutorialMediaAsset;
  alt: LocalizedCopy;
  variants: {
    enLight?: TutorialMediaAsset | null;
    enDark?: TutorialMediaAsset | null;
    arLight?: TutorialMediaAsset | null;
    arDark?: TutorialMediaAsset | null;
  };
}

export interface TutorialStep {
  id: string;
  title: LocalizedCopy;
  body: LocalizedCopy;
  tip?: LocalizedCopy | null;
  media?: TutorialMediaSlot | null;
}

export interface Tutorial {
  id: string;
  slug: string;
  category: TutorialCategory;
  title: LocalizedCopy;
  summary: LocalizedCopy;
  introduction: LocalizedCopy;
  duration: LocalizedCopy;
  level: LocalizedCopy;
  cover: TutorialMediaSlot;
  steps: TutorialStep[];
  position: number;
  featuredPosition?: number | null;
  revision: number;
}

export interface TutorialLibraryCategory {
  slug: string;
  label: LocalizedCopy;
}

export interface TutorialLibraryItem {
  slug: string;
  category: TutorialLibraryCategory;
  title: LocalizedCopy;
  summary: LocalizedCopy;
  duration: LocalizedCopy;
  level: LocalizedCopy;
  cover: TutorialMediaSlot;
  stepCount: number;
}

type CachedTutorialResult<T> =
  | { status: 'ok'; data: T }
  | { status: 'not-found' };

export type TutorialFetchResult<T> = CachedTutorialResult<T> | { status: 'unavailable' };

const internalApiUrl = (process.env.KIRA_TUTORIAL_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const publicApiUrl = (process.env.NEXT_PUBLIC_KIRA_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const MEDIA_PATH_PREFIX = '/api/v1/tutorial-media/';

export async function getTutorialCategories(): Promise<TutorialFetchResult<TutorialCategory[]>> {
  return request({ kind: 'categories' });
}

export async function getTutorials(options: { category?: string; featured?: boolean } = {}): Promise<TutorialFetchResult<Tutorial[]>> {
  return request({ kind: 'tutorials', category: options.category, featured: options.featured });
}

export async function getTutorial(slug: string): Promise<TutorialFetchResult<Tutorial>> {
  if (!isValidTutorialSlug(slug)) {
    return { status: 'not-found' };
  }
  // Check membership against the bounded cached tutorial list before creating
  // a per-slug unstable_cache entry, preventing unbounded negative cache growth.
  const tutorials = await getTutorials();
  if (tutorials.status === 'unavailable') {
    return { status: 'unavailable' };
  }
  if (tutorials.status !== 'ok' || !tutorials.data.some((item) => item.slug === slug)) {
    return { status: 'not-found' };
  }
  return request({ kind: 'tutorial', slug });
}

type TutorialFailureKind = TutorialTransportFailureKind | 'schema';

class TutorialApiFailure extends Error {
  constructor(kind: TutorialFailureKind) {
    super(`Tutorial API unavailable (${kind})`);
    this.name = 'TutorialApiFailure';
  }
}

async function fetchValidated<T>(resource: TutorialRequest, validate: (value: unknown) => T): Promise<CachedTutorialResult<T>> {
  let failureKind: TutorialFailureKind = 'network';
  try {
    // Bounded no-store transport: no raw response enters the cache before validation.
    const response = await fetchTutorialJson(`${internalApiUrl}${tutorialRequestPath(resource)}`, resource.kind === 'tutorial');
    // An authoritative archive replaces a positive cache entry. Throwing here would
    // preserve the old tutorial on every refresh, potentially indefinitely.
    if (response.status === 'not-found') return response;
    failureKind = 'schema';
    return { status: 'ok', data: validate(response.data) };
  } catch (error) {
    // Next logs background rejections itself. Never attach the original error,
    // message, body or cause: JSON/network errors can contain upstream content.
    throw new TutorialApiFailure(error instanceof TutorialTransportFailure ? error.kind : failureKind);
  }
}

async function executeRequest<T>(resource: TutorialRequest, validate: (value: unknown) => T): Promise<TutorialFetchResult<T>> {
  // Outside both catches and the cached callback: do not swallow Next's dynamic
  // rendering control flow or bake a backend-less build's unavailable UI into ISR.
  await connection();
  try {
    return await unstable_cache(
      () => fetchValidated(resource, validate),
      [tutorialCacheKey(internalApiUrl, publicApiUrl, resource)],
      { revalidate: 60 },
    )();
  } catch (error) {
    // Cold failures are uncached. On refresh failure Next returns the last validated
    // value (including a cached not-found) and never reaches this fallback.
    console.error(error instanceof TutorialApiFailure ? error.message : 'Tutorial API unavailable (cache)');
    return { status: 'unavailable' };
  }
}

const cachedCategories = cache(() => executeRequest({ kind: 'categories' }, categoryArray));

const cachedTutorials = cache((categoryFilter: string, featuredFilter: string) =>
  executeRequest(
    {
      kind: 'tutorials',
      category: categoryFilter || undefined,
      featured: featuredFilter === 'true' ? true : featuredFilter === 'false' ? false : undefined,
    },
    tutorialArray,
  ),
);

const cachedTutorial = cache((slug: string) => executeRequest({ kind: 'tutorial', slug }, tutorial));

function request(resource: { kind: 'categories' }): Promise<TutorialFetchResult<TutorialCategory[]>>;
function request(resource: { kind: 'tutorials'; category?: string; featured?: boolean }): Promise<TutorialFetchResult<Tutorial[]>>;
function request(resource: { kind: 'tutorial'; slug: string }): Promise<TutorialFetchResult<Tutorial>>;
function request(resource: TutorialRequest): Promise<TutorialFetchResult<TutorialCategory[] | Tutorial[] | Tutorial>> {
  if (resource.kind === 'categories') return cachedCategories();
  if (resource.kind === 'tutorial') return cachedTutorial(resource.slug);
  return cachedTutorials(
    resource.category ?? '',
    resource.featured === undefined ? '' : String(resource.featured),
  );
}

function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${path} must be an object`);
  return value as Record<string, unknown>;
}

function string(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value) throw new Error(`${path} must be a non-empty string`);
  return value;
}

function number(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) throw new Error(`${path} must be a non-negative integer`);
  return value;
}

function positiveInteger(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) throw new Error(`${path} must be a positive integer`);
  return value;
}

export function validateMediaAssetUrl(rawUrl: string, path: string, baseUrl = publicApiUrl): string {
  const normalizedBase = baseUrl.replace(/\/$/, '');
  const expectedOrigin = new URL(normalizedBase).origin;

  if (
    rawUrl.includes('\\')
    || rawUrl.startsWith('//')
    || (!rawUrl.startsWith('/') && !/^https?:\/\//i.test(rawUrl))
  ) {
    throw new Error(`${path}.url must be a valid tutorial media URL`);
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl, expectedOrigin);
  } catch {
    throw new Error(`${path}.url must be an absolute URL or ${MEDIA_PATH_PREFIX} path`);
  }

  if (
    (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
    || parsed.origin !== expectedOrigin
    || parsed.username
    || parsed.password
    || !parsed.pathname.startsWith(MEDIA_PATH_PREFIX)
    || parsed.pathname.length <= MEDIA_PATH_PREFIX.length
    || parsed.search
    || parsed.hash
  ) {
    throw new Error(`${path}.url must resolve within ${expectedOrigin}${MEDIA_PATH_PREFIX}`);
  }

  return parsed.href;
}

function localized(value: unknown, path: string): LocalizedCopy {
  const item = object(value, path);
  return { en: string(item.en, `${path}.en`), ar: string(item.ar, `${path}.ar`) };
}

function category(value: unknown, path = 'category'): TutorialCategory {
  const item = object(value, path);
  const iconCode = string(item.iconCode, `${path}.iconCode`);
  if (!['book', 'search', 'download', 'settings'].includes(iconCode)) throw new Error(`${path}.iconCode is unsupported`);
  return {
    id: string(item.id, `${path}.id`),
    slug: string(item.slug, `${path}.slug`),
    label: localized(item.label, `${path}.label`),
    iconCode: iconCode as TutorialCategory['iconCode'],
    position: number(item.position, `${path}.position`),
    revision: number(item.revision, `${path}.revision`),
  };
}

function asset(value: unknown, path: string, baseUrl = publicApiUrl): TutorialMediaAsset {
  const item = object(value, path);
  const contentType = string(item.contentType, `${path}.contentType`);
  if (contentType !== 'image/jpeg' && contentType !== 'image/png') throw new Error(`${path}.contentType is unsupported`);
  const rawUrl = string(item.url, `${path}.url`);
  return {
    id: string(item.id, `${path}.id`),
    url: validateMediaAssetUrl(rawUrl, path, baseUrl),
    contentType,
    width: positiveInteger(item.width, `${path}.width`),
    height: positiveInteger(item.height, `${path}.height`),
    sha256: string(item.sha256, `${path}.sha256`),
  };
}

function optionalAsset(value: unknown, path: string, baseUrl = publicApiUrl) {
  return value === null || value === undefined ? null : asset(value, path, baseUrl);
}

function mediaSlot(value: unknown, path: string, baseUrl = publicApiUrl): TutorialMediaSlot {
  const item = object(value, path);
  const variants = object(item.variants, `${path}.variants`);
  return {
    default: asset(item.default, `${path}.default`, baseUrl),
    alt: localized(item.alt, `${path}.alt`),
    variants: {
      enLight: optionalAsset(variants.enLight, `${path}.variants.enLight`, baseUrl),
      enDark: optionalAsset(variants.enDark, `${path}.variants.enDark`, baseUrl),
      arLight: optionalAsset(variants.arLight, `${path}.variants.arLight`, baseUrl),
      arDark: optionalAsset(variants.arDark, `${path}.variants.arDark`, baseUrl),
    },
  };
}

function step(value: unknown, path: string, baseUrl = publicApiUrl): TutorialStep {
  const item = object(value, path);
  return {
    id: string(item.id, `${path}.id`),
    title: localized(item.title, `${path}.title`),
    body: localized(item.body, `${path}.body`),
    tip: item.tip === null || item.tip === undefined ? null : localized(item.tip, `${path}.tip`),
    media: item.media === null || item.media === undefined ? null : mediaSlot(item.media, `${path}.media`, baseUrl),
  };
}

export function tutorial(value: unknown, path = 'tutorial', baseUrl = publicApiUrl): Tutorial {
  const item = object(value, path);
  if (!Array.isArray(item.steps) || item.steps.length === 0) throw new Error(`${path}.steps must be a non-empty array`);
  const slug = string(item.slug, `${path}.slug`);
  if (!isValidTutorialSlug(slug)) throw new Error(`${path}.slug is invalid`);
  const featuredPosition = item.featuredPosition;
  return {
    id: string(item.id, `${path}.id`),
    slug,
    category: category(item.category, `${path}.category`),
    title: localized(item.title, `${path}.title`),
    summary: localized(item.summary, `${path}.summary`),
    introduction: localized(item.introduction, `${path}.introduction`),
    duration: localized(item.duration, `${path}.duration`),
    level: localized(item.level, `${path}.level`),
    cover: mediaSlot(item.cover, `${path}.cover`, baseUrl),
    steps: item.steps.map((stepValue, index) => step(stepValue, `${path}.steps[${index}]`, baseUrl)),
    position: number(item.position, `${path}.position`),
    featuredPosition: featuredPosition === null || featuredPosition === undefined ? null : number(featuredPosition, `${path}.featuredPosition`),
    revision: number(item.revision, `${path}.revision`),
  };
}

function categoryArray(value: unknown): TutorialCategory[] {
  if (!Array.isArray(value)) throw new Error('categories must be an array');
  return value.map((item, index) => category(item, `categories[${index}]`));
}

function tutorialArray(value: unknown): Tutorial[] {
  if (!Array.isArray(value)) throw new Error('tutorials must be an array');
  return value.map((item, index) => tutorial(item, `tutorials[${index}]`));
}
