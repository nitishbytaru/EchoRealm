import Link from "next/link";
import { TypingBubble } from "@/components/brand/BrandMarks";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background p-6 text-center text-foreground">
      <TypingBubble className="rotate-3" />
      <h1 className="text-3xl font-extrabold tracking-tight">
        No echo <span className="nb-sticker-word bg-primary">here.</span>
      </h1>
      <p className="text-sm font-medium text-muted-foreground">This page doesn&apos;t exist, or it has moved.</p>
      <Link href="/" className={buttonVariants({})}>Go home</Link>
    </main>
  );
}
