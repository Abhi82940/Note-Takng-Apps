"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import Link from "next/link";
import { toast } from "sonner";

export default function NotesPage() {
  const [notes, setNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const fetchNotes = async () => {
      try {
        const res = await fetch("/api/notes");
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (res.ok) {
          const data = await res.json();
          setNotes(data.notes || []);
        } else {
          toast.error("Failed to load notes");
        }
      } catch (err) {
        toast.error("Network error");
      } finally {
        setLoading(false);
      }
    };
    fetchNotes();
  }, [router]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="flex justify-between items-center p-4 bg-white border-b">
        <h1 className="text-xl font-bold">NoteShare</h1>
        <Button variant="ghost" onClick={handleLogout}>Logout</Button>
      </header>

      <main className="flex-1 p-4 max-w-5xl mx-auto w-full">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-semibold">My Notes</h2>
          <Link href="/notes/new">
            <Button>+ Create Note</Button>
          </Link>
        </div>

        {loading ? (
          <p className="text-center py-10">Loading notes...</p>
        ) : notes.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-lg shadow-sm border">
            <p className="text-gray-500 mb-4">No notes yet.</p>
            <Link href="/notes/new">
              <Button>Create your first note</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {notes.map((note) => (
              <Card key={note.id} className="flex flex-col">
                <CardHeader>
                  <CardTitle className="text-lg truncate">{note.title}</CardTitle>
                </CardHeader>
                <CardContent className="flex-1">
                  <p className="text-sm text-gray-600 line-clamp-3 mb-4">
                    {note.content}
                  </p>
                  <div className="text-xs text-gray-500 space-y-1">
                    {note.shares && note.shares.length > 0 ? (
                      <>
                        <p>Share Type: <span className="font-medium text-gray-700">{note.shares[0].shareType}</span></p>
                        <p>Access Type: <span className="font-medium text-gray-700">{note.shares[0].accessType}</span></p>
                        <p>Expiry: <span className="font-medium text-gray-700">{note.shares[0].expiresAt ? new Date(note.shares[0].expiresAt).toLocaleString() : 'Never'}</span></p>
                        <p>Views: <span className="font-medium text-gray-700">{note.shares[0].viewCount}</span></p>
                        <p>Status: <span className="font-medium text-gray-700">
                          {note.shares[0].isRevoked ? "Revoked" : note.shares[0].isUsed ? "Consumed" : "Active"}
                        </span></p>
                      </>
                    ) : (
                      <p>Created: {new Date(note.createdAt).toLocaleDateString()}</p>
                    )}
                  </div>
                </CardContent>
                <CardFooter className="flex gap-2">
                  <Link href={`/notes/${note.id}`} className="flex-1">
                    <Button variant="outline" className="w-full">Open</Button>
                  </Link>
                  <Link href={`/notes/${note.id}`} className="flex-1">
                    <Button variant="secondary" className="w-full">Share</Button>
                  </Link>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
