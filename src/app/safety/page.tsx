import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";
export const metadata: Metadata = { title: "Staying safe", description: "Simple habits for meeting someone you found online." };
export default function Page() { return <ProsePage title="Staying safe">
  <h2>Before you meet</h2><ul><li>Keep talking here until you feel ready to share your number.</li><li>Have a video call first. Someone who always has a reason to refuse may not be who they say.</li><li>Ask for details that can be checked, such as a workplace, and check them.</li></ul>
  <h2>When you meet</h2><ul><li>Choose a public place and travel there on your own.</li><li>Tell a family member who you are meeting, where, and when you will be back.</li></ul>
  <h2>Money</h2><p>Never send money, gifts, gold or bank details, whatever the reason. This is the most common sign of a scam. Report it straight away.</p>
  <h2>Tell us</h2><p>Use Report or Block on any profile or chat. If you are in danger, call the police emergency line on 119 in Sri Lanka first.</p></ProsePage>; }
