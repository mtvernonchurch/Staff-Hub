import Link from "next/link";
import { PRESENT_PATH } from "@/lib/domain/presentation-request";

export const metadata = { title: "Sunday Service Presentation" };

export default function PresentationThanksPage() {
  return (
    <main className="sign-in present-page">
      <section className="sign-card present-card">
        <p className="kicker">Mt Vernon Church · Columbus</p>
        <h1>We have your request</h1>
        <p>Thank you. Your Sunday Service Presentation request is in. A person from Mt Vernon will follow up with you.</p>
        <p>Sending this form does not reserve the Sunday or approve stage time, a slide, a video, or a lobby table. Pastoral Leadership decides.</p>
        <p>
          <Link href={PRESENT_PATH}>Send another request</Link>
        </p>
      </section>
    </main>
  );
}
