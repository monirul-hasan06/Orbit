import Link from "next/link";
export default function Home() {
  return (
    <main className="wrap">
<<<<<<< HEAD
      <p className="font-bold text-teal-700">Orbit</p>
      <h1 className="text-3xl font-bold">Test an Android app for 14 days</h1>
      <p>Join a closed test, check in daily and get paid for your testing work.</p>
      <Link href="/login" className="btn block text-center">Join or log in</Link>
      <Link href="/faq" className="block underline">Rules and privacy</Link>
=======
      <h1 className="text-3xl font-bold">Test an Android app for 14 days</h1>
      <p>Join a closed test, check in daily and get paid for your testing work.</p>
      <Link href="/login" className="btn block text-center">Join or log in</Link>
>>>>>>> 5c093d3963145a57833f5f039ee2d6ce7c280bea
      <footer className="pt-24 text-center text-xs text-slate-500"><Link href="/admin">Admin</Link></footer>
    </main>
  );
}
