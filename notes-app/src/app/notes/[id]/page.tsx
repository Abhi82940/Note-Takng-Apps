"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

export default function NoteDetailPage() {
  const router = useRouter();
  const params = useParams();
  const [note, setNote] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchNote = async () => {
      try {
        const res = await fetch(`/api/notes/${params.id}`);
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (res.ok) {
          const data = await res.json();
          setNote(data.note);
        } else {
          toast.error("Failed to load note details");
        }
      } catch (err) {
        toast.error("Network error");
      } finally {
        setLoading(false);
      }
    };
    fetchNote();
  }, [params.id, router]);

  const handleRevoke = async (shareId: string) => {
    try {
      const res = await fetch(`/api/shares/${shareId}/revoke`, { method: "POST" });
      if (res.ok) {
        toast.success("Link revoked successfully");
        setNote({
          ...note,
          shares: note.shares.map((s: any) => s.id === shareId ? { ...s, isRevoked: true } : s)
        });
      } else {
        toast.error("Failed to revoke link");
      }
    } catch (err) {
      toast.error("Error revoking link");
    }
  };

  const origin = process.env.NEXT_PUBLIC_APP_URL || (typeof window !== "undefined" && window.location.origin ? window.location.origin : "");

  if (loading) return <div className="p-10 text-center">Loading...</div>;
  if (!note) return <div className="p-10 text-center">Note not found.</div>;

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-3xl mx-auto py-8">
        <Button variant="ghost" className="mb-4" onClick={() => router.push("/notes")}>← Back to Notes</Button>
        
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="text-3xl">Note Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-1">Title</h3>
              <p className="text-lg font-medium">{note.title}</p>
            </div>
            
            <div>
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-1">Content</h3>
              <div className="bg-gray-100 p-4 rounded-md whitespace-pre-wrap text-sm border">
                {note.content}
              </div>
            </div>
          </CardContent>
        </Card>

        <h2 className="text-xl font-bold mb-4">Share Links</h2>
        {note.shares.length === 0 ? (
          <p className="text-gray-500">No share links generated for this note.</p>
        ) : (
          <div className="space-y-6">
            {note.shares.map((share: any) => {
              const shareUrl = `${origin}/share/${share.token}`;
              
              return (
                <Card key={share.id} className={share.isRevoked ? "opacity-60" : ""}>
                  <CardContent className="pt-6 space-y-4">
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline">{share.shareType}</Badge>
                      <Badge variant="secondary">{share.accessType}</Badge>
                      {share.isRevoked && <Badge variant="destructive">Revoked</Badge>}
                      {share.shareType === "ONE_TIME" && share.isUsed && <Badge variant="destructive">Used</Badge>}
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500 block mb-1">Expiry Date/Time:</span>
                        <span>{share.expiresAt ? new Date(share.expiresAt).toLocaleString() : "Never"}</span>
                      </div>
                      <div>
                        <span className="text-gray-500 block mb-1">View Count:</span>
                        <span className="font-medium text-lg">{share.viewCount}</span>
                      </div>
                      <div>
                        <span className="text-gray-500 block mb-1">Status:</span>
                        <span>{share.isRevoked ? "Revoked" : share.isUsed ? "Consumed" : "Active"}</span>
                      </div>
                    </div>

                    <div>
                      <span className="text-gray-500 block mb-1 text-sm">Share Link:</span>
                      <div className="flex gap-2">
                        <Input value={shareUrl} readOnly />
                        <Button variant="outline" onClick={() => {
                          navigator.clipboard.writeText(shareUrl);
                          toast.success("Link copied!");
                        }}>Copy Link</Button>
                      </div>
                    </div>

                    {share.accessType === "PASSWORD" && (
                      <div>
                        <span className="text-gray-500 block mb-1 text-sm">Access Key:</span>
                        <p className="text-xs text-amber-600 mb-2">Hidden for security. Generate a new link if forgotten.</p>
                      </div>
                    )}

                    <div className="flex gap-2 pt-2 border-t">
                      <Button variant="secondary" size="sm" onClick={() => {
                        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent("Check out this note: " + shareUrl)}`, '_blank');
                      }}>
                        Share via WhatsApp
                      </Button>
                      {!share.isRevoked && (
                        <Button variant="destructive" size="sm" onClick={() => handleRevoke(share.id)}>
                          Revoke Link
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
