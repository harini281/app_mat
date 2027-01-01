import Link from "next/link";
import { ProsePage } from "@/components/prose-page";
export default function NotFound() { return <ProsePage title="Page not found"><p>The link may be old or mistyped.</p><Link href="/" className="btn btn-primary">Go to the home page</Link></ProsePage>; }
