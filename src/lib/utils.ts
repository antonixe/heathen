import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

/*
  Velocity: every class list built here also carries `beui`. beUI components build their
  classes through cn(), so this marks each beUI element (and its subtree) for the isolation
  layer in styles/beui-bridge.css, which shields it from index.css's global element rules.
  Keep this when a `shadcn add` offers to overwrite the file.
*/
export function cn(...inputs: ClassValue[]) {
  return twMerge("beui", clsx(inputs))
}
