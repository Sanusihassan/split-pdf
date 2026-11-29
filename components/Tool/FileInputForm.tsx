import React, { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
// store
import { selectToolState, type ToolState } from "../../src/store";
import {
  handleUpload,
  type SplitPDFUploadState,
} from "../../src/handlers/handleUpload";
import { handleChange } from "../../src/handlers/handleChange";
import { useFileStore } from "../../src/file-store";
// types
import type { tools } from "../../src/content";
import { preloadPdfjs } from "../../src/utils";
import type { Paths } from "../../src/content/content";
type AcceptedFileTypes = {
  [key in ".pdf" | ".pptx" | ".docx" | ".xlsx" | ".jpg" | ".html"]: string;
};
interface FileInputFormProps {
  data: {
    type: string;
    to: string;
  };
  acceptedFileTypes: AcceptedFileTypes;
  errors: any;
  lang: string;
  tools: tools;
}
export const FileInputForm: React.FC<FileInputFormProps> = ({
  data,
  acceptedFileTypes,
  errors,
  lang,
  tools,
}) => {
  const path = data.to.replace("/", "") as Paths;
  const errorMessage = useSelector(
    (state: { tool: ToolState }) => state.tool.errorMessage,
  );
  const fileName = useSelector(
    (state: { tool: ToolState }) => state.tool.fileName,
  );
  const toolState = useSelector(selectToolState);

  const dispatch = useDispatch();
  // file store
  const { files, setFiles, setFileInput, setSubmitBtn, setDownloadBlob } =
    useFileStore();

  // refs
  const fileInput = useRef<HTMLInputElement | null>(null);
  const submitBtn = useRef<HTMLButtonElement | null>(null);
  // The button and its file input are server-rendered and work before the
  // JS has loaded. A file picked or dropped before then is recorded by
  // EarlyDrop.astro (which also shows the overlay/spinner) and processed
  // here once React is ready, so nothing is lost.
  const handledChange = useRef(false);
  useEffect(() => {
    setFileInput(fileInput);
    setSubmitBtn(submitBtn);
    const w = window as Window & {
      __toolReady?: boolean;
      __earlyFiles?: FileList | null;
      __hideEarlyDrop?: () => void;
    };
    w.__toolReady = true;
    const early = w.__earlyFiles;
    w.__earlyFiles = null;
    if (!handledChange.current && early && early.length) {
      handleChange(
        { target: { files: early } } as unknown as React.ChangeEvent<HTMLInputElement>,
        dispatch, setFiles, errors, files, path,
      );
    }
    // hide the early spinner once the file view has had a frame to render
    requestAnimationFrame(() => w.__hideEarlyDrop?.());
    // PDF tools: warm up pdf.js while the user is still choosing a file
    if (data.type === ".pdf") preloadPdfjs();
  }, [setFileInput, setSubmitBtn]);
  return (
    <form
      onClick={(e) => {
        e.stopPropagation();
      }}
      onSubmit={(e) => {
        const uploadState: SplitPDFUploadState = {
          path: "split-pdf", // Your API endpoint
          errorMessage: toolState.errorMessage,
          fileName: toolState.fileName || files[0]?.name || "",

          // Split PDF specific state from Redux
          splitMode: toolState.splitMode,
          pageCount: toolState.pageCount,
        };
        // Add mode-specific parameters
        if (toolState.splitMode === "split_by_range") {
          uploadState.rangeMode = toolState.rangeMode;

          if (toolState.rangeMode === "custom_range") {
            // Convert customRanges to format without id
            uploadState.customRanges = toolState.customRanges.map((range) => ({
              from: range.from,
              to: range.to,
            }));
            uploadState.mergeRanges = toolState.mergeRanges;
          } else if (toolState.rangeMode === "fixed_range") {
            uploadState.fixedRangeValue = toolState.fixedRangeValue;
          }
        } else if (toolState.splitMode === "extract_pages") {
          uploadState.extractMode = toolState.extractMode;
          uploadState.selectedPages = toolState.selectedPages;

          if (toolState.extractMode === "select_pages") {
            uploadState.mergeExtracted = toolState.mergeExtracted;
          }
        }
        handleUpload(e, dispatch, uploadState, files, errors, setDownloadBlob);
      }}
      method="POST"
      encType="multipart/form-data"
    >
      <div
        className={`upload-btn ${path}`}
        onClick={(e) => {
          e.stopPropagation();
        }}
        role="button"
      >
        {lang == "ar" ? (
          <bdi>
            {tools.select} {tools.files}
            <span className="text-uppercase">
              {data.type.replace(".", "")}
            </span>{" "}
          </bdi>
        ) : (
          <bdi>
            {tools.select}{" "}
            <span className="text-uppercase">{data.type.replace(".", "")}</span>{" "}
            {tools.files}
          </bdi>
        )}
        <input
          type="file"
          name="files"
          accept={
            acceptedFileTypes[data.type as keyof typeof acceptedFileTypes]
          }
          multiple
          autoComplete="off"
          aria-label={`${tools.select} ${data.type.replace(".", "").toUpperCase()} ${tools.files}`}
          ref={fileInput}
          className="position-absolute file-input"
          onClick={(e) => {
            e.stopPropagation();
          }}
          onChange={(e) => {
            handledChange.current = true;
            handleChange(e, dispatch, setFiles, errors, files, path);
          }}
        />
      </div>
      <button type="submit" ref={submitBtn} className="d-none">
        submit
      </button>
    </form>
  );
};
