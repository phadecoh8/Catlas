import {
  NextResponse,
} from 'next/server';

// TODO: refresh the Supabase session here, per docs/ARCHITECTURE.md.

export function proxy() {
  return NextResponse.next();
}
