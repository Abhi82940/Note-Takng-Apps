import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4 text-center">
      <div className="max-w-md space-y-6">
        <h1 className="text-5xl font-bold tracking-tight text-gray-900">NOTE SHARE</h1>
        <h2 className="text-2xl font-semibold text-gray-700">Secure Note Sharing</h2>
        <p className="text-lg text-gray-500">
          Create notes and share them securely with expiring links.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
          <Link href="/login" className="w-full sm:w-auto">
            <Button size="lg" className="w-full">Login</Button>
          </Link>
          <Link href="/register" className="w-full sm:w-auto">
            <Button variant="outline" size="lg" className="w-full">Register</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
