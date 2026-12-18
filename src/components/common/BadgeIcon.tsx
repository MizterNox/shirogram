import { Award, Camera, Crown, Heart, Newspaper, Sparkles } from "lucide-react";
import type { ProfileBadge } from "../../lib/domain";

export function BadgeIcon({ icon }: { icon: ProfileBadge["icon"] }) {
  switch (icon) {
    case "camera":
      return <Camera size={13} />;
    case "newspaper":
      return <Newspaper size={13} />;
    case "sparkles":
      return <Sparkles size={13} />;
    case "heart":
      return <Heart size={13} />;
    case "crown":
      return <Crown size={13} />;
    default:
      return <Award size={13} />;
  }
}
