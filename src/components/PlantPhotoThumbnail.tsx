"use client";

import { usePhotoUrl } from "@/lib/privatePhotos";
import { isR2Photo } from "@/lib/photoPath";
import { useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { getPhotoThumbnailUrl } from "@/lib/supabaseOperations";

interface PlantPhotoThumbnailProps {
  photoUrl: string | null;
  plantNumber: number;
}

export default function PlantPhotoThumbnail({
  photoUrl,
  plantNumber,
}: PlantPhotoThumbnailProps) {
  const [failedThumbnail, setFailedThumbnail] = useState<string>();
  const imageUrl = usePhotoUrl(photoUrl, failedThumbnail !== photoUrl);
  if (!photoUrl || !imageUrl) {
    return (
      <span className="flex h-14 w-14 items-center justify-center rounded-md bg-gray-100 text-gray-400">
        <ImageIcon aria-hidden="true" size={20} />
      </span>
    );
  }

  return (
    <span className="block h-14 w-14 overflow-hidden rounded-md bg-gray-100">
      {/* Arbitrary public Supabase URLs cannot be declared statically for next/image. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={isR2Photo(photoUrl) ? imageUrl : getPhotoThumbnailUrl(photoUrl) || photoUrl}
        alt={`Miniatura de la planta N° ${plantNumber}`}
        loading="lazy"
        decoding="async"
        onError={(event) => {
          if (isR2Photo(photoUrl)) {
            setFailedThumbnail(photoUrl);
          } else if (event.currentTarget.src !== photoUrl) {
            event.currentTarget.src = photoUrl;
          }
        }}
        className="h-full w-full object-cover"
      />
    </span>
  );
}
