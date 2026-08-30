"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Lock } from "lucide-react";

export default function SharePage() {
  const params = useParams();
  const token = params.token as string;
  
  const [note, setNote] = useState<{ title: string; content: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<string | null>(null);
  const [requiresPassword, setRequiresPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [unlocking, setUnlocking] = useState(false);

  useEffect(() => {
    fetchNote();
  }, [token]);

  const fetchNote = async (accessKey?: string) => {
    try {
      const body = accessKey ? JSON.stringify({ password: accessKey }) : undefined;
      const res = await fetch(`/api/shares/view/${token}`, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : {},
        body,
      });

      if (res.ok) {
        const data = await res.json();
        setNote(data.note);
        setErrorState(null);
        setRequiresPassword(false);
      } else {
        const data = await res.json();
        const errStr = data.error || "Error";
        
        if (errStr === "Password required") {
          setRequiresPassword(true);
          setErrorState(null);
        } else if (errStr === "Invalid password") {
          toast.error("Invalid access key.");
        } else if (errStr === "Link revoked") {
          setErrorState("This share link has been revoked.");
        } else if (errStr === "Link expired") {
          setErrorState("This share link has expired.");
        } else if (errStr === "One-time link already used") {
          setErrorState("This one-time share link has already been used.");
        } else if (errStr === "Not found") {
          setErrorState("Invalid or unavailable share link.");
        } else {
          setErrorState(errStr);
        }
      }
    } catch (err) {
      setErrorState("Network error");
    } finally {
      setLoading(false);
      setUnlocking(false);
    }
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setUnlocking(true);
    fetchNote(password);
  };

  const handleWhatsAppShare = () => {
    const url = window.location.href;
    const text = `Check out this note: ${url}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, "_blank");
  };

  if (loading) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center">Loading...</div>;
  }

  if (errorState) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center py-8">
          <CardContent>
            <p className="text-xl font-medium text-red-600">{errorState}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (requiresPassword) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <Lock className="w-12 h-12 mx-auto text-gray-400 mb-2" />
            <CardTitle>Protected Note</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-center text-gray-600 mb-6">This note requires an access key.</p>
            <form onSubmit={handleUnlock} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="password">Access Key</label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={unlocking}>
                {unlocking ? "Unlocking..." : "Unlock Note"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (note) {
    return (
      <div className="min-h-screen bg-gray-50 p-4 py-12">
        <div className="max-w-3xl mx-auto space-y-6">
          <Card>
            <CardHeader className="border-b bg-gray-50/50">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">Shared Note</h2>
              <CardTitle className="text-3xl">{note.title}</CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="whitespace-pre-wrap text-gray-800 text-lg leading-relaxed">
                {note.content}
              </div>
            </CardContent>
          </Card>
          
          <div className="flex justify-center">
            <Button onClick={handleWhatsAppShare} className="bg-green-600 hover:bg-green-700">
              Share via WhatsApp
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
