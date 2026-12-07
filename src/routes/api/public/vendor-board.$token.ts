import { createFileRoute } from "@tanstack/react-router";

const TOKEN = /^[a-f0-9]{32}$/;

export const Route = createFileRoute("/api/public/vendor-board/$token")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!TOKEN.test(params.token)) return Response.json({ message: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
        try {
          const { vendorBoard } = await import("@/lib/vendor-board.server");
          const board = await vendorBoard(params.token);
          if (!board) return Response.json({ message: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
          return Response.json(board, { headers: { "Cache-Control": "no-store" } });
        } catch {
          console.error("vendor board failed");
          return Response.json({ message: "The shop page could not be loaded." }, { status: 500, headers: { "Cache-Control": "no-store" } });
        }
      },
    },
  },
});
