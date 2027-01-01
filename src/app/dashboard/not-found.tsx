import { Empty } from "@/components/ui";
export default function NotFound() { return <Empty title="This page is not available" action={{ href: "/dashboard", label: "Back to dashboard" }}>The member may have hidden their profile, or the link may be out of date.</Empty>; }
