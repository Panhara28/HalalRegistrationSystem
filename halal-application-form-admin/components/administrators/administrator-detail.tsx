"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { roleLabel } from "@/lib/roles";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch, getStoredUser } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

function formatPersonName(item: any) {
  const en = [item?.first_name_en, item?.last_name_en].filter(Boolean).join(" ").trim();
  const kh = [item?.first_name_kh, item?.last_name_kh].filter(Boolean).join(" ").trim();
  return en || kh || item?.email || "N/A";
}

function formatDateTime(iso?: string | null) {
  if (!iso) return "N/A";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "N/A";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdministratorDetail({ id }: { id: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [admin, setAdmin] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [changingRole, setChangingRole] = useState(false);

  const me = getStoredUser();
  const isSelf = me?._id === id;

  const load = () => {
    setIsLoading(true);
    setLoadError(null);
    return apiFetch<any>(`/admin/administrators/${id}`)
      .then((res) => {
        setAdmin(res.data || null);
      })
      .catch((err) => {
        setLoadError((err as Error)?.message || "Unable to load administrator.");
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleRoleChange = async (role: string) => {
    setChangingRole(true);
    try {
      await apiFetch(`/admin/administrators/${id}/role`, {
        method: "PUT",
        body: JSON.stringify({ role }),
      });
      toast({ variant: "success", title: "Role updated", description: `Now ${roleLabel(role)}.` });
      load();
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Error",
        description: (err as Error)?.message || "Failed to update role.",
      });
    } finally {
      setChangingRole(false);
    }
  };

  if (isLoading) return <p className="text-sm text-gray-500">Loading...</p>;

  if (loadError || !admin) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={() => router.push("/administrators")}>
          <ArrowLeft className="h-4 w-4" /> Back to list
        </Button>
        <p className="text-sm text-red-600">{loadError || "Administrator not found."}</p>
      </div>
    );
  }

  const isActive = admin.is_active !== false;
  const departmentName = admin.department?.name_en || admin.department?.name_kh || "N/A";

  return (
    <div className="space-y-6">
      <Button variant="outline" size="sm" onClick={() => router.push("/administrators")}>
        <ArrowLeft className="h-4 w-4" /> Back to list
      </Button>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold text-gray-900">{formatPersonName(admin)}</h1>
        <Badge
          className={
            isActive
              ? "bg-green-100 text-green-700 hover:bg-green-100"
              : "bg-gray-100 text-gray-700 hover:bg-gray-100"
          }
        >
          {isActive ? "Active" : "Inactive"}
        </Badge>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-xs text-gray-500">Staff Role</p>
            <div className="mt-1">
              <Select
                value={admin.role}
                onValueChange={handleRoleChange}
                disabled={changingRole || isSelf}
              >
                <SelectTrigger className="w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="reviewer">Reviewer</SelectItem>
                  <SelectItem value="halal_expert">Halal Expert</SelectItem>
                  <SelectItem value="oknha_expert">President of HICIRAC</SelectItem>
                  <SelectItem value="cabinet">Minister Of Commerce, Chairman of CHSC</SelectItem>
                </SelectContent>
              </Select>
              {isSelf && (
                <p className="mt-1 text-xs text-gray-400">You can't change your own role.</p>
              )}
            </div>
          </div>
          <div>
            <p className="text-xs text-gray-500">Department</p>
            <p className="mt-0.5 text-sm font-medium text-gray-900">{departmentName}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Created</p>
            <p className="mt-0.5 text-sm font-medium text-gray-900">
              {formatDateTime(admin.createdAt)}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Email</p>
            <p className="mt-0.5 text-sm font-medium text-gray-900">{admin.email || "N/A"}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Username</p>
            <p className="mt-0.5 text-sm font-medium text-gray-900">
              {admin.username ? `@${admin.username}` : "N/A"}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Phone</p>
            <p className="mt-0.5 text-sm font-medium text-gray-900">
              {admin.phone_number || "N/A"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
