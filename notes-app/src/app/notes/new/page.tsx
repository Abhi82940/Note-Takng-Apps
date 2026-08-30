"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

export default function CreateNotePage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [expiry, setExpiry] = useState("");
  const [shareType, setShareType] = useState("TIME_BASED");
  const [accessType, setAccessType] = useState("PUBLIC");
  const [loading, setLoading] = useState(false);
  const [shareInfo, setShareInfo] = useState<{ url: string; password?: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // First, create the note
      const noteRes = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content }),
      });

      if (!noteRes.ok) {
        toast.error("Failed to create note");
        return;
      }
      
      const { note } = await noteRes.json();

      // Then, create the share link
      const shareRes = await fetch("/api/shares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noteId: note.id,
          shareType,
          accessType,
          expiresAt: shareType === "TIME_BASED" && expiry ? new Date(expiry).toISOString() : null,
        }),
      });

      if (!shareRes.ok) {
        toast.error("Failed to generate share link");
        return;
      }

      const { share, password } = await shareRes.json();
      const origin = process.env.NEXT_PUBLIC_APP_URL || (typeof window !== "undefined" && window.location.origin ? window.location.origin : "");
      
      setShareInfo({
        url: `${origin}/share/${share.token}`,
        password: password || undefined,
      });

      toast.success("Note created successfully");
    } catch (err) {
      toast.error("An error occurred");
    } finally {
      setLoading(false);
    }
  };

  if (shareInfo) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col p-4 items-center justify-center">
        <Card className="w-full max-w-lg">
          <CardHeader>
            <CardTitle>Note Created Successfully!</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Share Link</Label>
              <div className="flex gap-2 mt-1">
                <Input value={shareInfo.url} readOnly />
                <Button onClick={() => {
                  navigator.clipboard.writeText(shareInfo.url);
                  toast.success("Link copied!");
                }}>Copy</Button>
              </div>
            </div>
            
            {shareInfo.password && (
              <div className="bg-amber-50 p-4 rounded-md border border-amber-200">
                <Label className="text-amber-900">Access Key (Password)</Label>
                <p className="text-sm text-amber-700 mb-2">Save this key! It will not be shown again.</p>
                <div className="flex gap-2">
                  <Input value={shareInfo.password} readOnly className="bg-white" />
                  <Button variant="outline" onClick={() => {
                    navigator.clipboard.writeText(shareInfo.password!);
                    toast.success("Access key copied!");
                  }}>Copy</Button>
                </div>
              </div>
            )}
            
            <div className="pt-4 flex gap-2">
              <Button onClick={() => {
                window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent("Check out this note: " + shareInfo.url)}`, '_blank');
              }} variant="secondary" className="flex-1">Share via WhatsApp</Button>
              <Button onClick={() => router.push("/notes")} className="flex-1">Back to Notes</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-2xl mx-auto py-8">
        <Button variant="ghost" className="mb-4" onClick={() => router.back()}>← Back</Button>
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Create Note</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="content">Content</Label>
                <Textarea
                  id="content"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                  rows={6}
                />
              </div>

              <div className="space-y-4 border-t pt-4">
                <h3 className="text-lg font-medium">Share Settings</h3>
                
                <div className="space-y-3">
                  <Label>Share Type</Label>
                  <RadioGroup value={shareType} onValueChange={setShareType} className="flex flex-col gap-2">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="ONE_TIME" id="r1" />
                      <Label htmlFor="r1" className="font-normal">One-time access</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="TIME_BASED" id="r2" />
                      <Label htmlFor="r2" className="font-normal">Time-based access</Label>
                    </div>
                  </RadioGroup>
                </div>

                {shareType === "TIME_BASED" && (
                  <div className="space-y-2">
                    <Label htmlFor="expiry">Expiry Date & Time</Label>
                    <Input
                      id="expiry"
                      type="datetime-local"
                      value={expiry}
                      onChange={(e) => setExpiry(e.target.value)}
                      required={shareType === "TIME_BASED"}
                    />
                  </div>
                )}

                <div className="space-y-3 pt-2">
                  <Label>Access Type</Label>
                  <RadioGroup value={accessType} onValueChange={setAccessType} className="flex flex-col gap-2">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="PUBLIC" id="a1" />
                      <Label htmlFor="a1" className="font-normal">Public access</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="PASSWORD" id="a2" />
                      <Label htmlFor="a2" className="font-normal">Password-protected access</Label>
                    </div>
                  </RadioGroup>
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Creating..." : "Create Note"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
