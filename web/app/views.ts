// Screens with their own address (/history and so on); every other screen lives at /.
// Kept out of cinematch.tsx because server pages can't import values from a 'use client' file.
export const URL_VIEWS = ["tutorial", "trending", "history"] as const;
