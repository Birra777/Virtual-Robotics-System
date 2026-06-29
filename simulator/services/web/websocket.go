package main

import (
	"encoding/json"
	"log"
	"time"

	"github.com/gorilla/websocket"
)

const (
	// Time allowed to write a message to the peer
	writeWait = 10 * time.Second

	// Time allowed to read the next pong message from the peer
	pongWait = 60 * time.Second

	// Send pings to peer with this period. Must be less than pongWait
	pingPeriod = (pongWait * 9) / 10

	// Maximum message size allowed from peer
	maxMessageSize = 512
)

// WSMessage represents a WebSocket message
type WSMessage struct {
	Type      string      `json:"type"`
	Data      interface{} `json:"data"`
	Timestamp time.Time   `json:"timestamp"`
	UserID    string      `json:"user_id,omitempty"`
	SessionID string      `json:"session_id,omitempty"`
}

// WSClient represents a WebSocket client
type WSClient struct {
	ID       string
	UserID   string
	Username string
	Conn     *websocket.Conn
	Send     chan []byte
	Hub      *WebSocketHub

	// Session-specific data
	SessionID string
	Rooms     map[string]bool
}

// WebSocketHub maintains the set of active clients and broadcasts messages to them
type WebSocketHub struct {
	// Registered clients
	clients map[*WSClient]bool

	// Inbound messages from the clients
	broadcast chan []byte

	// Register requests from the clients
	Register chan *WSClient

	// Unregister requests from clients
	Unregister chan *WSClient

	// Room-based messaging
	rooms map[string]map[*WSClient]bool
}

func NewWebSocketHub() *WebSocketHub {
	return &WebSocketHub{
		clients:    make(map[*WSClient]bool),
		broadcast:  make(chan []byte),
		Register:   make(chan *WSClient),
		Unregister: make(chan *WSClient),
		rooms:      make(map[string]map[*WSClient]bool),
	}
}

func (h *WebSocketHub) Start() {
	for {
		select {
		case client := <-h.Register:
			h.clients[client] = true
			client.Rooms = make(map[string]bool)

			// Send welcome message
			welcome := WSMessage{
				Type:      "connection",
				Data:      map[string]string{"status": "connected", "client_id": client.ID},
				Timestamp: time.Now(),
			}
			h.sendToClient(client, welcome)

			log.Printf("✅ WebSocket client registered: %s (%s)", client.Username, client.ID)

		case client := <-h.Unregister:
			if _, ok := h.clients[client]; ok {
				delete(h.clients, client)
				close(client.Send)

				// Remove from all rooms
				for room := range client.Rooms {
					h.leaveRoom(client, room)
				}

				log.Printf("❌ WebSocket client unregistered: %s (%s)", client.Username, client.ID)
			}

		case message := <-h.broadcast:
			for client := range h.clients {
				select {
				case client.Send <- message:
				default:
					delete(h.clients, client)
					close(client.Send)
				}
			}
		}
	}
}

func (h *WebSocketHub) Stop() {
	// Close all client connections
	for client := range h.clients {
		close(client.Send)
	}
}

func (h *WebSocketHub) sendToClient(client *WSClient, message WSMessage) {
	data, err := json.Marshal(message)
	if err != nil {
		log.Printf("❌ Error marshaling message: %v", err)
		return
	}

	select {
	case client.Send <- data:
	default:
		delete(h.clients, client)
		close(client.Send)
	}
}

func (h *WebSocketHub) broadcastToRoom(room string, message WSMessage) {
	data, err := json.Marshal(message)
	if err != nil {
		log.Printf("❌ Error marshaling room message: %v", err)
		return
	}

	if roomClients, exists := h.rooms[room]; exists {
		for client := range roomClients {
			select {
			case client.Send <- data:
			default:
				delete(h.clients, client)
				delete(roomClients, client)
				close(client.Send)
			}
		}
	}
}

func (h *WebSocketHub) joinRoom(client *WSClient, room string) {
	if h.rooms[room] == nil {
		h.rooms[room] = make(map[*WSClient]bool)
	}
	h.rooms[room][client] = true
	client.Rooms[room] = true

	// Notify room about new member
	message := WSMessage{
		Type: "room_joined",
		Data: map[string]interface{}{
			"room":      room,
			"user":      client.Username,
			"user_id":   client.UserID,
			"client_id": client.ID,
		},
		Timestamp: time.Now(),
	}
	h.broadcastToRoom(room, message)

	log.Printf("🚪 Client %s joined room: %s", client.Username, room)
}

func (h *WebSocketHub) leaveRoom(client *WSClient, room string) {
	if roomClients, exists := h.rooms[room]; exists {
		if _, inRoom := roomClients[client]; inRoom {
			delete(roomClients, client)
			delete(client.Rooms, room)

			// Clean up empty rooms
			if len(roomClients) == 0 {
				delete(h.rooms, room)
			}

			// Notify room about member leaving
			message := WSMessage{
				Type: "room_left",
				Data: map[string]interface{}{
					"room":      room,
					"user":      client.Username,
					"user_id":   client.UserID,
					"client_id": client.ID,
				},
				Timestamp: time.Now(),
			}
			h.broadcastToRoom(room, message)

			log.Printf("🚪 Client %s left room: %s", client.Username, room)
		}
	}
}

func (c *WSClient) ReadPump() {
	defer func() {
		c.Hub.Unregister <- c
		c.Conn.Close()
	}()

	c.Conn.SetReadLimit(maxMessageSize)
	c.Conn.SetReadDeadline(time.Now().Add(pongWait))
	c.Conn.SetPongHandler(func(string) error {
		c.Conn.SetReadDeadline(time.Now().Add(pongWait))
		return nil
	})

	for {
		_, messageData, err := c.Conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("❌ WebSocket error: %v", err)
			}
			break
		}

		var message WSMessage
		if err := json.Unmarshal(messageData, &message); err != nil {
			log.Printf("❌ Error unmarshaling message: %v", err)
			continue
		}

		// Set message metadata
		message.UserID = c.UserID
		message.Timestamp = time.Now()

		// Handle different message types
		c.handleMessage(&message)
	}
}

func (c *WSClient) WritePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		c.Conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.Send:
			c.Conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			w, err := c.Conn.NextWriter(websocket.TextMessage)
			if err != nil {
				return
			}
			w.Write(message)

			// Add queued messages to the current message
			n := len(c.Send)
			for i := 0; i < n; i++ {
				w.Write([]byte{'\n'})
				w.Write(<-c.Send)
			}

			if err := w.Close(); err != nil {
				return
			}

		case <-ticker.C:
			c.Conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.Conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

func (c *WSClient) handleMessage(message *WSMessage) {
	switch message.Type {
	case "join_room":
		if roomName, ok := message.Data.(string); ok {
			c.Hub.joinRoom(c, roomName)
		}

	case "leave_room":
		if roomName, ok := message.Data.(string); ok {
			c.Hub.leaveRoom(c, roomName)
		}

	case "simulation_start":
		c.handleSimulationStart(message)

	case "simulation_stop":
		c.handleSimulationStop(message)

	case "simulation_data":
		c.handleSimulationData(message)

	case "robot_control":
		c.handleRobotControl(message)

	case "sensor_data":
		c.handleSensorData(message)

	case "chat_message":
		c.handleChatMessage(message)

	case "ping":
		// Respond with pong
		pong := WSMessage{
			Type:      "pong",
			Data:      message.Data,
			Timestamp: time.Now(),
		}
		c.Hub.sendToClient(c, pong)

	default:
		log.Printf("⚠️ Unknown message type: %s from %s", message.Type, c.Username)
	}
}

func (c *WSClient) handleSimulationStart(message *WSMessage) {
	data, ok := message.Data.(map[string]interface{})
	if !ok {
		log.Printf("❌ Invalid simulation start data from %s", c.Username)
		return
	}

	// Extract simulation parameters
	sessionID, _ := data["session_id"].(string)
	c.SessionID = sessionID

	// Join simulation room
	if sessionID != "" {
		roomName := "simulation:" + sessionID
		c.Hub.joinRoom(c, roomName)
	}

	// Broadcast to room
	response := WSMessage{
		Type: "simulation_started",
		Data: map[string]interface{}{
			"session_id": sessionID,
			"user":       c.Username,
			"timestamp":  time.Now(),
		},
		Timestamp: time.Now(),
		UserID:    c.UserID,
		SessionID: sessionID,
	}

	if sessionID != "" {
		roomName := "simulation:" + sessionID
		c.Hub.broadcastToRoom(roomName, response)
	}

	log.Printf("🚀 Simulation started via WebSocket: %s by %s", sessionID, c.Username)
}

func (c *WSClient) handleSimulationStop(message *WSMessage) {
	data, ok := message.Data.(map[string]interface{})
	if !ok {
		log.Printf("❌ Invalid simulation stop data from %s", c.Username)
		return
	}

	sessionID, _ := data["session_id"].(string)

	// Broadcast to room
	response := WSMessage{
		Type: "simulation_stopped",
		Data: map[string]interface{}{
			"session_id": sessionID,
			"user":       c.Username,
			"timestamp":  time.Now(),
		},
		Timestamp: time.Now(),
		UserID:    c.UserID,
		SessionID: sessionID,
	}

	if sessionID != "" {
		roomName := "simulation:" + sessionID
		c.Hub.broadcastToRoom(roomName, response)

		// Leave simulation room
		c.Hub.leaveRoom(c, roomName)
	}

	c.SessionID = ""

	log.Printf("⏹️ Simulation stopped via WebSocket: %s by %s", sessionID, c.Username)
}

func (c *WSClient) handleSimulationData(message *WSMessage) {
	// Forward simulation data to all clients in the same session room
	if c.SessionID != "" {
		roomName := "simulation:" + c.SessionID
		message.SessionID = c.SessionID
		c.Hub.broadcastToRoom(roomName, *message)
	}
}

func (c *WSClient) handleRobotControl(message *WSMessage) {
	data, ok := message.Data.(map[string]interface{})
	if !ok {
		log.Printf("❌ Invalid robot control data from %s", c.Username)
		return
	}

	// Add user information
	data["user_id"] = c.UserID
	data["username"] = c.Username

	// Broadcast to simulation room
	if c.SessionID != "" {
		roomName := "simulation:" + c.SessionID
		response := WSMessage{
			Type:      "robot_control",
			Data:      data,
			Timestamp: time.Now(),
			UserID:    c.UserID,
			SessionID: c.SessionID,
		}
		c.Hub.broadcastToRoom(roomName, response)
	}
}

func (c *WSClient) handleSensorData(message *WSMessage) {
	// Forward sensor data to all clients in the same session room
	if c.SessionID != "" {
		roomName := "simulation:" + c.SessionID
		message.SessionID = c.SessionID
		c.Hub.broadcastToRoom(roomName, *message)
	}
}

func (c *WSClient) handleChatMessage(message *WSMessage) {
	data, ok := message.Data.(map[string]interface{})
	if !ok {
		log.Printf("❌ Invalid chat message from %s", c.Username)
		return
	}

	// Add user information
	data["user_id"] = c.UserID
	data["username"] = c.Username
	data["timestamp"] = time.Now()

	// Determine target room
	roomName := "general"
	if c.SessionID != "" {
		roomName = "simulation:" + c.SessionID
	}

	response := WSMessage{
		Type:      "chat_message",
		Data:      data,
		Timestamp: time.Now(),
		UserID:    c.UserID,
	}

	c.Hub.broadcastToRoom(roomName, response)
}

// GetConnectedClients returns the number of connected clients
func (h *WebSocketHub) GetConnectedClients() int {
	return len(h.clients)
}

// GetRoomClients returns the number of clients in a specific room
func (h *WebSocketHub) GetRoomClients(room string) int {
	if roomClients, exists := h.rooms[room]; exists {
		return len(roomClients)
	}
	return 0
}

// BroadcastSystemMessage broadcasts a system message to all clients
func (h *WebSocketHub) BroadcastSystemMessage(messageType, content string) {
	message := WSMessage{
		Type: messageType,
		Data: map[string]interface{}{
			"content":   content,
			"system":    true,
			"timestamp": time.Now(),
		},
		Timestamp: time.Now(),
	}

	data, err := json.Marshal(message)
	if err != nil {
		log.Printf("❌ Error marshaling system message: %v", err)
		return
	}

	h.broadcast <- data
}

// SendUserMessage sends a message to a specific user
func (h *WebSocketHub) SendUserMessage(userID string, message WSMessage) {
	for client := range h.clients {
		if client.UserID == userID {
			h.sendToClient(client, message)
			break
		}
	}
}
