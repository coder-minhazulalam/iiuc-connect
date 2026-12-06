import { redirect } from "next/navigation";

export default async function PublicMentorRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/members/${id}#request-heading`);
}
