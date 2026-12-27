import Link from "next/link";
import { access } from "@/lib/guard";

import { manage } from "./actions";

export default async function Manage({ searchParams }: { searchParams: Promise<{ app?: string; msg?: string }> }) {
  const { app: id = "", msg } = await searchParams;
  const { db, can, inScope } = await access();
  const { data: app } = await db.from("apps").select("*,testers(id,full_name,email,trashed_at),feedback(id,type,message,anonymous,testers(full_name))").eq("id", id).maybeSingle();
  if (!app || !inScope(id)) return <p className="wrap">App not found.</p>;

  const hidden = (action: string) => <><input type="hidden" name="app_id" value={id} /><input type="hidden" name="action" value={action} /></>;
  return (
    <main className="wrap">
      <Link href="/admin" className="underline">Back to admin</Link>
      <h1 className="text-2xl font-bold">{app.name}</h1>
      {msg && <p role="status" className="font-semibold">{msg.slice(0, 120)}</p>}
      <form action={manage} className="space-y-2">{hidden("task")}
        <input name="day" type="number" min="1" placeholder="Day" className="input" /><input name="task" placeholder="Task for that day" className="input" /><button className="btn">Save task</button></form>

      <h2 className="font-bold">Feedback</h2>
      {app.feedback.map((x: any) => <p key={x.id}>{x.type} from {x.anonymous ? "hidden name" : x.testers?.full_name}: {x.message}</p>)}
      {can("danger_zone", id) && <>
        <h2 className="font-bold">Testers (trash keeps them 7 days)</h2>
        {app.testers.map((t: any) => <form key={t.id} action={manage} className="flex justify-between gap-2">{hidden(t.trashed_at ? "restore" : "trash")}<input type="hidden" name="tester_id" value={t.id} /><span>{t.full_name} ({t.email})</span><button className="underline">{t.trashed_at ? "Restore" : "Delete"}</button></form>)}
        <h2 className="font-bold text-red-600">Danger zone (permanent)</h2>
        <a className="btn block text-center" href={`/api/export?app=${id}`}>Download summary</a>
        {[["clear", "Clear all screenshots"], ["purge", "Purge project users"]].map(([a, label]) => <form key={a} action={manage} className="space-y-2">{hidden(a)}<input name="slug" required placeholder={`Type ${app.slug}`} className="input" /><button className="w-full rounded-lg bg-red-700 py-3 font-semibold text-white">{label}</button></form>)}
      </>}
    </main>
  );
}
