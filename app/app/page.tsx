"use client";

import { useState, useEffect, useRef } from "react";

const Claudetest = () => {
  // ---------- STORAGE ----------

  const [roomId, setRoomId] = useState(""); // what the user is currently typing
  const [RoomInfoOverlay, setRoomInfoOverlay] = useState(""); // only set once the room id is confirmed valid

  const [bgFiles, setBgFiles] = useState<string[]>([]); // list of filenames from public/bg
  const [selectedBg, setSelectedBg] = useState(""); // filename user picked from dropdown

  const [finalImage, setFinalImage] = useState(""); // combined preview image

  const canvasRef = useRef<HTMLCanvasElement>(null); // hidden canvas used for drawing
  const imageContainerRef = useRef<HTMLDivElement>(null); // ref for fullscreen container

  // ---------- LOAD BACKGROUND LIST WHEN PAGE OPENS ----------

  useEffect(() => {
    fetch("/api/listBackgrounds")
      .then((res) => res.json())
      .then((files) => setBgFiles(files));
  }, []);

  // ---------- AUTO-COMBINE WHENEVER ROOM OR BACKGROUND CHANGES ----------

  useEffect(() => {
    const backgroundFile = selectedBg || "default.png";
    drawCombinedImage(backgroundFile);
  }, [RoomInfoOverlay, selectedBg]);

  // ---------- FUNCTIONS ----------

  function handleRoomIdChange(e: React.ChangeEvent<HTMLInputElement>) {
    setRoomId(e.target.value);
  }

  function handleSubmit() {
    // clear
    setRoomInfoOverlay("");

    // check not empty
    if (roomId.trim() == "") return;

    const path = "/img/" + String(roomId) + ".png";

    const SchduleInfoOverlay = new Image();
    SchduleInfoOverlay.src = path;

    // wait for load
    SchduleInfoOverlay.onload = function () {
      setRoomInfoOverlay(path);
    };
  }

  // press enter 2 submit
  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      handleSubmit();
    }
  }

  // get background
  function handleBgSelect(bg: React.ChangeEvent<HTMLSelectElement>) {
    setSelectedBg(bg.target.value);
  }

  // draws background + room image together onto the hidden canvas
  function drawCombinedImage(backgroundFile: string) {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const bg = new Image();
    bg.src = "/bg/" + backgroundFile;

    bg.onload = function () {
      canvas.width = bg.width;
      canvas.height = bg.height;
      ctx.drawImage(bg, 0, 0, canvas.width, canvas.height);

      const rio = new Image();
      rio.src = RoomInfoOverlay;

      rio.onload = function () {
        ctx.drawImage(rio, 0, 0, canvas.width, canvas.height);
        setFinalImage(canvas.toDataURL("image/png"));
      };
    };
  }

  // runs when user clicks "Download"
  function downloadImage() {
    const dllink = document.createElement("a");
    dllink.href = finalImage;
    dllink.download = "room-" + roomId + ".png";
    dllink.click();
  }

  // toggles fullscreen mode on the preview image container
  function toggleFullscreen() {
    if (!imageContainerRef.current) return;

    if (!document.fullscreenElement) {
      if (imageContainerRef.current.requestFullscreen) {
        imageContainerRef.current.requestFullscreen();
      } else if ((imageContainerRef.current as any).webkitRequestFullscreen) {
        /* Safari / iOS fallback */
        (imageContainerRef.current as any).webkitRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if ((document as any).webkitExitFullscreen) {
        /* Safari fallback */
        (document as any).webkitExitFullscreen();
      }
    }
  }

  // graphics

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
        padding: "16px",
        boxSizing: "border-box",
      }}
    >
      {/* STEP 1: always visible - room id box + submit button */}
      <div style={{ display: "flex", gap: 8 }}>
        <input
          type="number"
          value={roomId}
          onChange={handleRoomIdChange}
          onKeyDown={handleKeyDown}
          placeholder="Enter your room ID"
          style={{ padding: 10, fontSize: 16, textAlign: "center" }}
        />
        <button onClick={handleSubmit}>Submit</button>
      </div>

      {/* STEP 2: only appears once RoomInfoOverlay is confirmed valid */}
      {RoomInfoOverlay && (
        <>
          <select value={selectedBg} onChange={handleBgSelect}>
            <option value="">Default background</option>
            {bgFiles
              .filter((file) => file !== "default.png")
              .map((file) => (
                <option key={file} value={file}>
                  {file}
                </option>
              ))}
          </select>

          {/* hidden canvas - only used behind the scenes for drawing */}
          <canvas ref={canvasRef} style={{ display: "none" }} />

          {/* live preview */}
          {finalImage && (
            <>
              {/* Wrapper container for fullscreen handling */}
              <div
                ref={imageContainerRef}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "100%",
                  maxWidth: "600px",
                  backgroundColor: "rgba(0,0,0,0.03)",
                  borderRadius: "8px",
                  padding: "8px",
                  boxSizing: "border-box",
                }}
              >
                <img
                  src={finalImage}
                  alt="Room Preview"
                  style={{
                    width: "100%",
                    height: "auto",
                    maxHeight: "70vh",
                    objectFit: "contain",
                    borderRadius: "4px",
                  }}
                />
              </div>

              {/* ACTION BUTTONS */}
              <div style={{ display: "flex", gap: 12 }}>
                <button onClick={toggleFullscreen}>Fullscreen</button>
                <button onClick={downloadImage}>Download Image</button>
              </div>
            </>
          )}
        </>
      )}
    </main>
  );
};

export default Claudetest;