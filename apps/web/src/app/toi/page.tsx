import type { Metadata } from "next";
import { AdminLink } from "./admin-link";
import { PasskeySection } from "./passkey-section";
import { PasswordSections } from "./password-section";
import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = { title: "Tôi" };

export default function ProfilePage() {
  return (
    <section aria-labelledby="tieu-de-toi" className="flex flex-col gap-3">
      <h1 id="tieu-de-toi" className="text-title-2">
        Tôi
      </h1>
      <div className="rounded-lg bg-surface p-4">
        <h2 className="text-headline">Hồ sơ và gia đình</h2>
        <p className="mt-1 text-footnote text-text-muted">
          Quản lý tài khoản Garmin đã kết nối, thành viên trong gia đình và quyền xem dữ liệu của
          từng người.
        </p>
      </div>
      <AdminLink />
      <PasskeySection />
      <PasswordSections />
      <SignOutButton />
    </section>
  );
}
