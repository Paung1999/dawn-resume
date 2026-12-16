import { useMutation } from "@tanstack/react-query";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { ApiError } from "./api";
import { dawnApi } from "./dawn-api";
import { pdfFileName } from "./resume-edit";
import { writeExport } from "./saved-data";

/** Makes the resume's PDF and opens the phone's share sheet (email, chat, Drive, print). The web preview downloads it. */
export function useSharePdf(resumeId: string) {
  const share = useMutation({
    mutationFn: async (resumeName: string) => {
      const fileName = pdfFileName(resumeName);
      const uri = writeExport(fileName, await dawnApi.exportResumePdf(resumeId));
      if (Platform.OS !== "web") {
        await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: fileName });
      }
    }
  });
  return {
    share: share.mutate,
    sharing: share.isPending,
    error: share.error ? share.error instanceof ApiError ? share.error.message : "Could not share this PDF. Try again." : null
  };
}
