export class RealtimeCodeEditorSDK {
  constructor(editorInstance) {
    this.webSocketUrl = "wss://vkdah80ot0.execute-api.ap-south-1.amazonaws.com/production/";
    this.editor = editorInstance;
    this.socket = null;
  }

  connect() {
    this.socket = new WebSocket(this.webSocketUrl);

    this.socket.onopen = () => {
      console.log("🟢 Connected to WebSocket");
    };

    this.socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === "code-update") {
        this.editor.setValue(data.content);
        console.log("📥 Code received:", data.content);
      }
    };

    this.socket.onerror = (err) => {
      console.error("❗ WebSocket error:", err);
    };

    this.socket.onclose = () => {
      console.warn("🔌 WebSocket closed");
    };
  }

  sendCodeUpdate(code) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({
        action: "edit",
        content: code
      }));
    }
  }
}
