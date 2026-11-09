"use client";

// Cloned from the Business Registration nominee-shareholder admin's
// /en/secured/admin/roles/add ("Add Role"). A created role can never be
// assigned to a real user — User.role is a strict enum of just
// "admin"|"reviewer" (see models/user.model.ts on the API side) — so
// this note replaces the reference's "New roles start with every
// permission disabled" with something that explains that constraint
// instead.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api";

export default function RoleAdd() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch("/admin/roles", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), description: description.trim() || undefined }),
      });
      router.push("/role-permission/assign");
    } catch (err) {
      setError((err as Error)?.message || "Unable to create role.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Add Role</h1>

      <div className="max-w-2xl rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Role Name</Label>
            <div className="relative">
              <ShieldCheck className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Content Manager"
                className="pl-9"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What this role is for (optional)"
              rows={3}
            />
          </div>
          <p className="text-xs text-gray-500">
            New roles start with every permission disabled. They also can't be assigned to any
            account yet — this system's user role field only accepts "Admin" or "Reviewer" until
            that's extended to recognize new roles.
          </p>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex items-center gap-3">
            <Button onClick={handleSubmit} disabled={!name.trim() || submitting}>
              {submitting ? "Creating..." : "Create Role"}
            </Button>
            <Button variant="outline" onClick={() => router.push("/role-permission/assign")}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
