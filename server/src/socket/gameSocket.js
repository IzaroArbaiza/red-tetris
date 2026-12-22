import { Game } from '../models/Game.js'

const games = new Map()
const MAX_CHAR = /^[a-zA-Z0-9_-]+$/

function emitGameUpdated(io, game) {
	io.to(game.name).emit('gameUpdated', {
		room: game.name,
		status: game.status,
		players: Array.from(game.players.values())
	})
}

function finishIfOver(game) {
	if(!game.shouldFinish())
		return
	game.finish()
	const winner = game.getAlivePlayers()[0]
	console.log(`[Game] Game finished in room ${game.name}. Winner: ${winner?.name ?? 'none'}`)
}

export function setupSocketEvents(io) {
	io.on('connection', (socket) => {
		console.log(`[Socket] User connected with ID: ${socket.id}`)

		socket.on('joinGame', ({room, playerName}) => {
			if (!room || !playerName) {
				socket.emit('error', {message: `Player or room name missing`})
				return
			}
			if(room.length > 9 || playerName.length > 9) {
				socket.emit('error', {message: `Player or room name must be max 9 characters`})
				return
			}
			if (!MAX_CHAR.test(room) || !MAX_CHAR.test(playerName)) {
				socket.emit('error', {message: `Player or room name can only contain letters, numbers, hyphens and underscores`})
				return
			}
			if(!games.has(room)) {
				games.set(room, new Game(room))
				console.log(`[Game] Room created: ${room}`)
			}
			const game = games.get(room)
			if(game.status !== 'waiting') {
				socket.emit('error', {message: `Game already started`})
				return
			}
			if(game.isNameTaken(playerName)) {
				socket.emit('error', {message: `Name "${playerName}" is already taken`})
				return
			}
			if(game.isFull()) {
				socket.emit('error', {message: `Room is full (max 5 players)`})
				return
			}

			socket.join(room)

			const newPlayer = game.addPlayer(socket.id, playerName)
			console.log(`[Game] ${playerName} (${socket.id}) is ${newPlayer.isHost ? 'HOST' : 'PAYER'} joined room: ${room}`)
			
			io.to(room).emit('gameUpdated', {
				room: game.name,
				status: game.status,
				players: Array.from(game.players.values())
			})
		})

		socket.on('startGame', ({room}) => {
			const game = games.get(room)
			if(!game) {
				socket.emit('error', {message: `Room doesn't exist`})
				return
			}

			const player = game.players.get(socket.id)
			if(!player || !player.isHost){
				socket.emit('error', {message: `Only player host can start`})
				return
			}

			game.start()
			console.log(`[Game] Game started in room: ${room}`)
			console.log(`[Pieces] ${room}: ${game.pieces.map((p) => p.type).join(' ')}`)

			io.to(room).emit('gameStarted', {
				status: game.status,
				pieces: game.pieces
			})
		})

		socket.on('requestPieces', ({room, startIndex}) => {
			const game = games.get(room)
			if(!game || game.status !== 'playing')
				return
			const newPieces = game.getPieces(startIndex, 5)
			console.log(`[Pieces] ${room} -> ${game.players.get(socket.id)?.name} from ${startIndex}: ${newPieces.map((p) => p.type).join(' ')}`)
			socket.emit('morePieces', {
				startIndex,
				pieces: newPieces
			})
		})

		socket.on('gameOver', ({room}) => {
			const game = games.get(room)
			if(!game || game.status !== 'playing')
				return
			const player = game.players.get(socket.id)
			if(!player || player.lost)
				return
			player.lost = true
			console.log(`[Game] ${player.name} lost in room ${room}`)
			finishIfOver(game)
			emitGameUpdated(io, game)
		})

		socket.on('disconnect', () => {
			console.log(`[Socket] User disconnected, ID: ${socket.id}`)
			games.forEach((game, roomName) => {
				if(game.players.has(socket.id)){
					const removedPlayer = game.removePlayer(socket.id)
					if(game.players.size === 0) {
						games.delete(roomName)
						console.log(`[Game] Room ${roomName} removed`)
					} else {
						console.log(`[Game] ${removedPlayer?.name || 'Player'} left room "${roomName}"`)
						finishIfOver(game)
						emitGameUpdated(io, game)
					}
				}
			})
		})
	})
}
