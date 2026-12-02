
@tool
extends Node3D

# ASTERHALL UNIVERSITY - MAHJONG SOLITAIRE
# Six difficulty levels + menu + result reporting
# Godot 4.7.2
#
# Attach to MahjongGame.
# Do not replace the existing tile or camera scripts.

signal game_result_ready(result_data: Dictionary)

@export var build_difficulty_board: bool = false
@export_enum(
	"Beginner", "Amateur", "Intermediate",
	"Advanced", "Expert", "Master"
) var preview_difficulty: int = 0

const BOARD_NAME: String = "PlayableMahjongBoard"
const X_SPACING: float = 0.86
const Z_SPACING: float = 1.16
const LAYER_HEIGHT: float = 0.45
const TILE_WIDTH: float = 0.80
const TILE_DEPTH: float = 1.08

const NAMES: Array[String] = [
	"Beginner", "Amateur", "Intermediate",
	"Advanced", "Expert", "Master"
]
const COUNTS: Array[int] = [48, 72, 96, 120, 144, 144]
const HINT_LIMITS: Array[int] = [-1, 10, 6, 3, 1, 0]
const MISTAKE_PENALTIES: Array[int] = [3, 4, 5, 7, 9, 12]

enum GamePhase { MENU, PLAYING }

var _phase: GamePhase = GamePhase.MENU
var _building: bool = false
var _result_sent: bool = false
var _match_id: String = ""

var game_tiles: Array[Dictionary] = []
var tiles_remaining: int = 0
var selected_index: int = -1
var game_finished: bool = false

var _current_difficulty: int = 0
var _hint_remaining: int = -1
var _hints_used: int = 0
var _mistake_count: int = 0
var _elapsed: float = 0.0
var _last_clock_second: int = -1

var _links: Array[Dictionary] = []
var _removed: Array[bool] = []

var _game_camera: Camera3D
var _menu_root: ColorRect
var _menu_selector: OptionButton
var _menu_message: Label
var _play_panel: PanelContainer
var _status: Label
var _clock: Label
var _hint_button: Button


# ============================================================
# EDITOR BUILD AND STARTUP
# ============================================================

func _enter_tree() -> void:
	if Engine.is_editor_hint():
		set_process(true)


func _process(delta: float) -> void:
	if Engine.is_editor_hint():
		if build_difficulty_board:
			build_difficulty_board = false
			call_deferred("_build_board", preview_difficulty)
		return

	if _phase != GamePhase.PLAYING:
		return

	_elapsed += delta
	var seconds: int = int(floor(_elapsed))

	if seconds != _last_clock_second:
		_last_clock_second = seconds

		if _clock != null:
			_clock.text = "Time: %02d:%02d" % [
				int(floor(_elapsed / 60.0)),
				seconds % 60
			]


func _ready() -> void:
	if Engine.is_editor_hint():
		return

	# Do NOT start a puzzle automatically.
	var old_board: Node3D = (
		get_node_or_null(BOARD_NAME) as Node3D
	)

	if old_board != null:
		old_board.visible = false

	var source: Node3D = (
		get_node_or_null("../MahjongBoard") as Node3D
	)

	if source != null:
		source.visible = false

	_create_ui()
	_return_to_menu(
		"Welcome to Asterhall Mahjong.\n"
		+ "Choose your difficulty to begin."
	)


# ============================================================
# GAME MENU AND SESSION CONTROL
# ============================================================

func _start_from_menu() -> void:
	if _menu_selector == null:
		return

	_start_game(_menu_selector.get_selected_id())


func _start_game(mode: int) -> void:
	if _phase == GamePhase.PLAYING:
		return

	mode = clampi(mode, 0, 5)

	if not _build_board(mode):
		_return_to_menu(
			"Could not build the puzzle.\n"
			+ "Check Godot's Output panel."
		)
		return

	var board: Node3D = (
		get_node_or_null(BOARD_NAME) as Node3D
	)

	if board == null:
		_return_to_menu("Playable board not found.")
		return

	game_tiles.clear()
	var count: int = COUNTS[mode]

	for i in range(count):
		var tile: StaticBody3D = (
			board.get_node_or_null(
				"Tile_%03d" % i
			) as StaticBody3D
		)

		if tile == null:
			push_error(
				"Missing Mahjong tile %d." % i
			)
			_return_to_menu("A gameplay tile is missing.")
			return

		game_tiles.append({
			"node": tile,
			"id": str(tile.get_meta("mahjong_id", "")),
			"layer": int(
				tile.get_meta("mahjong_layer", 0)
			),
			"removed": false
		})

	_removed.clear()
	_removed.resize(count)
	_removed.fill(false)

	_current_difficulty = mode
	tiles_remaining = count
	selected_index = -1
	game_finished = false
	_result_sent = false

	_hint_remaining = HINT_LIMITS[mode]
	_hints_used = 0
	_mistake_count = 0
	_elapsed = 0.0
	_last_clock_second = -1

	# Unique ID lets our website ignore duplicates.
	_match_id = (
		str(Time.get_unix_time_from_system())
		+ "-" + str(randi())
	)

	if _hint_button != null:
		_hint_button.disabled = (
			_hint_remaining == 0
		)

	_phase = GamePhase.PLAYING

	board.visible = true
	_menu_root.visible = false
	_play_panel.visible = true

	_setup_camera()

	_show_status(
		"Find two matching free tiles."
	)

	print(
		"ASTERHALL: Started %s Mahjong (%d tiles)."
		% [NAMES[mode], count]
	)


func _return_to_menu(message: String) -> void:
	_phase = GamePhase.MENU
	game_finished = true
	selected_index = -1
	tiles_remaining = 0

	# This also prevents auto camera movement
	# until another game has started.
	game_tiles.clear()

	var board: Node3D = (
		get_node_or_null(BOARD_NAME) as Node3D
	)

	if board != null:
		board.visible = false

	if _play_panel != null:
		_play_panel.visible = false

	if _menu_root != null:
		_menu_root.visible = true

	if _menu_message != null:
		_menu_message.text = message


func _quit_to_menu() -> void:
	if _phase != GamePhase.PLAYING:
		return

	# An abandoned puzzle is not a completed game.
	# No result event, XP, or victory is registered.
	_return_to_menu(
		"Puzzle abandoned.\n"
		+ "No result was registered.\n"
		+ "Choose a difficulty to play again."
	)


# ============================================================
# ONCE-ONLY GAME RESULT
# ============================================================

func _finish_game(outcome: String) -> void:
	if _phase != GamePhase.PLAYING or _result_sent:
		return

	_result_sent = true
	game_finished = true

	var difficulty_name: String = (
		NAMES[_current_difficulty]
	)

	var final_seconds: int = int(ceil(_elapsed))

	# This matches the central result approach
	# already used by Asterhall Checkers.
	var result_data: Dictionary = {
		"gameId": "mahjong",
		"difficulty": difficulty_name,
		"duration": final_seconds,
		"result": outcome,
		"source": "played-mahjong",
		"matchId": _match_id,
		"mistakes": _mistake_count,
		"hintsUsed": _hints_used
	}

	# Send the result before returning to menu.
	game_result_ready.emit(result_data)

	print(
		"ASTERHALL MAHJONG RESULT: "
		+ JSON.stringify(result_data)
	)

	_send_browser_result(result_data)

	var heading: String = (
		"Puzzle complete!"
		if outcome == "won"
		else "No available matches remain."
	)

	_return_to_menu(
		"%s\nDifficulty: %s\n"
		% [heading, difficulty_name]
		+ "Final time: %02d:%02d\n"
		% [
			int(floor(float(final_seconds) / 60.0)),
			final_seconds % 60
		]
		+ "Mistakes: %d | Hints used: %d\n"
		% [_mistake_count, _hints_used]
		+ "Choose a difficulty to play again."
	)


func _send_browser_result(data: Dictionary) -> void:
	# Only browser exports can send messages
	# to Asterhall's website.
	if not OS.has_feature("web"):
		return

	var message: Dictionary = data.duplicate()
	message["type"] = "asterhall-mahjong-result"

	var script: String = (
		"window.parent.postMessage("
		+ JSON.stringify(message)
		+ ", window.location.origin);"
	)

	JavaScriptBridge.eval(script)


# ============================================================
# THE SIX EXISTING DIFFICULTY LAYOUTS
# ============================================================

func _make_layout(mode: int) -> Array[Dictionary]:
	var slots: Array[Dictionary] = []

	match mode:
		0:
			_add_rectangle(slots, 8, 6, 0)

		1:
			_add_rectangle(slots, 8, 8, 0)
			_add_rectangle(slots, 4, 2, 1)

		2:
			_add_rectangle(slots, 10, 8, 0)
			_add_rectangle(slots, 6, 2, 1)
			_add_rectangle(slots, 2, 2, 2)

		3:
			_add_rectangle(slots, 10, 8, 0)
			_add_rectangle(slots, 6, 4, 1)
			_add_rectangle(slots, 4, 3, 2)
			_add_rectangle(slots, 2, 2, 3)

		4:
			_add_turtle_base(slots)

			slots.append({
				"x": -6.5, "z": 0.0, "layer": 0
			})
			slots.append({
				"x": 6.5, "z": -0.5, "layer": 0
			})
			slots.append({
				"x": 6.5, "z": 0.5, "layer": 0
			})

			_add_rectangle(slots, 6, 6, 1)
			_add_rectangle(slots, 4, 4, 2)
			_add_rectangle(slots, 2, 2, 3)

			slots.append({
				"x": 0.0, "z": 0.0, "layer": 4
			})

		5:
			_add_turtle_base(slots)
			_add_rectangle(slots, 6, 6, 1)
			_add_rectangle(slots, 4, 4, 2)
			_add_rectangle(slots, 3, 2, 3)
			_add_rectangle(slots, 2, 1, 4)

	return slots


func _add_rectangle(
	slots: Array[Dictionary],
	columns: int,
	rows: int,
	level: int
) -> void:
	for z in range(rows):
		for x in range(columns):
			slots.append({
				"x": float(x)
					- (float(columns) - 1.0) * 0.5,
				"z": float(z)
					- (float(rows) - 1.0) * 0.5,
				"layer": level
			})


func _add_turtle_base(
	slots: Array[Dictionary]
) -> void:
	var widths: Array[int] = [
		8, 10, 12, 12, 12, 12, 10, 8
	]

	for z in range(widths.size()):
		var width: int = widths[z]

		for x in range(width):
			slots.append({
				"x": float(x)
					- (float(width) - 1.0) * 0.5,
				"z": float(z) - 3.5,
				"layer": 0
			})


# ============================================================
# TILE BLOCKING AND COVERING
# ============================================================

func _make_links(
	slots: Array[Dictionary]
) -> Array[Dictionary]:
	var result: Array[Dictionary] = []

	for i in range(slots.size()):
		var here: Dictionary = slots[i]
		var cx: float = float(here["x"])
		var cz: float = float(here["z"])
		var level: int = int(here["layer"])

		var covers: Array[int] = []
		var left: Array[int] = []
		var right: Array[int] = []

		for j in range(slots.size()):
			if i == j:
				continue

			var there: Dictionary = slots[j]
			var dx: float = float(there["x"]) - cx
			var dz: float = float(there["z"]) - cz
			var other_level: int = int(there["layer"])

			if other_level > level:
				if (
					absf(dx) * X_SPACING
						< TILE_WIDTH - 0.04
					and absf(dz) * Z_SPACING
						< TILE_DEPTH - 0.04
				):
					covers.append(j)

			elif other_level == level:
				if (
					absf(dz) * Z_SPACING
						< TILE_DEPTH - 0.06
				):
					if absf(dx + 1.0) < 0.05:
						left.append(j)
					if absf(dx - 1.0) < 0.05:
						right.append(j)

		result.append({
			"cover": covers,
			"left": left,
			"right": right
		})

	return result


func _slot_is_free(
	index: int,
	removed: Array[bool],
	links: Array[Dictionary]
) -> bool:
	if index < 0 or index >= removed.size():
		return false

	if removed[index]:
		return false

	var info: Dictionary = links[index]

	for j in info["cover"]:
		if not removed[int(j)]:
			return false

	var blocked_left: bool = false
	var blocked_right: bool = false

	for j in info["left"]:
		if not removed[int(j)]:
			blocked_left = true
			break

	for j in info["right"]:
		if not removed[int(j)]:
			blocked_right = true
			break

	return not (blocked_left and blocked_right)


func _is_free(index: int) -> bool:
	if _phase != GamePhase.PLAYING:
		return false

	return _slot_is_free(
		index, _removed, _links
	)


# ============================================================
# GENERATE A SOLVABLE PAIR SEQUENCE
# ============================================================

func _make_solution(
	slots: Array[Dictionary],
	links: Array[Dictionary]
) -> Array[Vector2i]:
	var rng: RandomNumberGenerator = (
		RandomNumberGenerator.new()
	)
	rng.randomize()

	var number_of_pairs: int = int(
		float(slots.size()) / 2.0
	)

	for _attempt in range(60):
		var removed: Array[bool] = []
		removed.resize(slots.size())
		removed.fill(false)

		var plan: Array[Vector2i] = []

		for _step in range(number_of_pairs):
			var available: Array[int] = []
			var highest: int = -1

			for i in range(slots.size()):
				if _slot_is_free(
					i, removed, links
				):
					available.append(i)
					highest = maxi(
						highest,
						int(slots[i]["layer"])
					)

			if available.size() < 2:
				break

			var preferred: Array[int] = []

			for i in available:
				if int(slots[i]["layer"]) == highest:
					preferred.append(i)

			var first: int = preferred[
				rng.randi_range(
					0,
					preferred.size() - 1
				)
			]

			var options: Array[int] = []

			for i in preferred:
				if i != first:
					options.append(i)

			if options.is_empty():
				for i in available:
					if i != first:
						options.append(i)

			if options.is_empty():
				break

			var second: int = options[
				rng.randi_range(
					0,
					options.size() - 1
				)
			]

			removed[first] = true
			removed[second] = true
			plan.append(
				Vector2i(first, second)
			)

		if plan.size() == number_of_pairs:
			return plan

	push_error(
		"Unable to generate Mahjong solution."
	)
	return []


# ============================================================
# TRADITIONAL MATCHABLE TILE DECK
# ============================================================

func _make_face_pairs() -> Array[Dictionary]:
	var pairs: Array[Dictionary] = []

	for family in [
		"bamboo", "dots", "characters"
	]:
		for number in range(1, 10):
			var tile_id: String = (
				"%s_%d" % [family, number]
			)

			for _copy_index in range(2):
				pairs.append({
					"a": tile_id,
					"b": tile_id
				})

	for wind_name in [
		"east", "south", "west", "north"
	]:
		var tile_id: String = (
			"wind_" + wind_name
		)

		for _copy_index in range(2):
			pairs.append({
				"a": tile_id,
				"b": tile_id
			})

	for dragon_name in [
		"red", "green", "white"
	]:
		var tile_id: String = (
			"dragon_" + dragon_name
		)

		for _copy_index in range(2):
			pairs.append({
				"a": tile_id,
				"b": tile_id
			})

	var flowers: Array[String] = [
		"flower_1_plum",
		"flower_2_orchid",
		"flower_3_chrysanthemum",
		"flower_4_bamboo"
	]

	var seasons: Array[String] = [
		"season_1_spring",
		"season_2_summer",
		"season_3_autumn",
		"season_4_winter"
	]

	for i in range(0, 4, 2):
		pairs.append({
			"a": flowers[i],
			"b": flowers[i + 1]
		})
		pairs.append({
			"a": seasons[i],
			"b": seasons[i + 1]
		})

	return pairs


func _tiles_match(
	first: int,
	second: int
) -> bool:
	var a: String = str(game_tiles[first]["id"])
	var b: String = str(game_tiles[second]["id"])

	if a == b:
		return true

	if (
		a.begins_with("flower_")
		and b.begins_with("flower_")
	):
		return true

	if (
		a.begins_with("season_")
		and b.begins_with("season_")
	):
		return true

	return false


# ============================================================
# GENERATE GAME BOARD
# ============================================================

func _build_board(mode: int) -> bool:
	if _building:
		return false

	_building = true
	mode = clampi(mode, 0, 5)

	var source_board: Node3D = (
		get_node_or_null("../MahjongBoard") as Node3D
	)

	if source_board == null:
		push_error("MahjongBoard is missing.")
		_building = false
		return false

	if source_board.has_method(
		"ensure_collection"
	):
		if not bool(
			source_board.call("ensure_collection")
		):
			push_error(
				"Could not restore source tiles."
			)
			_building = false
			return false

	var gallery: Node3D = (
		source_board.get_node_or_null(
			"AsterhallTileCollection"
		) as Node3D
	)

	if gallery == null:
		push_error(
			"AsterhallTileCollection is missing."
		)
		_building = false
		return false

	var masters: Dictionary = {}

	for child in gallery.get_children():
		if child is StaticBody3D:
			masters[str(child.name)] = child

	if masters.size() < 42:
		push_error(
			"Expected 42 tile designs; found %d."
			% masters.size()
		)
		_building = false
		return false

	var slots: Array[Dictionary] = _make_layout(mode)
	var total: int = COUNTS[mode]

	if slots.size() != total:
		push_error(
			"Wrong tile count for %s." % NAMES[mode]
		)
		_building = false
		return false

	var links: Array[Dictionary] = _make_links(slots)

	var solution: Array[Vector2i] = (
		_make_solution(slots, links)
	)

	var deck: Array[Dictionary] = (
		_make_face_pairs()
	)

	var pair_count: int = int(
		float(total) / 2.0
	)

	if (
		solution.size() != pair_count
		or deck.size() != 72
	):
		push_error(
			"Could not create a valid Mahjong deal."
		)
		_building = false
		return false

	deck.shuffle()

	var assigned: Array[String] = []
	assigned.resize(total)
	assigned.fill("")

	for i in range(pair_count):
		var pair: Vector2i = solution[i]

		assigned[pair.x] = str(deck[i]["a"])
		assigned[pair.y] = str(deck[i]["b"])

	for tile_id in assigned:
		if not masters.has(tile_id):
			push_error(
				"Missing tile design: " + tile_id
			)
			_building = false
			return false

	var root: Node = null

	if Engine.is_editor_hint():
		root = get_tree().edited_scene_root

		if root == null:
			push_error(
				"Save MahjongMain before editor build."
			)
			_building = false
			return false

	var staging: Node3D = Node3D.new()
	staging.name = "MahjongBoardStaging"
	add_child(staging)

	if root != null:
		staging.owner = root

	for i in range(total):
		var master: StaticBody3D = (
			masters[assigned[i]] as StaticBody3D
		)

		var tile: StaticBody3D = (
			master.duplicate() as StaticBody3D
		)

		if tile == null:
			push_error(
				"Could not duplicate tile %d." % i
			)
			remove_child(staging)
			staging.free()
			_building = false
			return false

		var slot: Dictionary = slots[i]

		tile.name = "Tile_%03d" % i
		tile.visible = true

		tile.position = Vector3(
			float(slot["x"]) * X_SPACING,
			float(slot["layer"]) * LAYER_HEIGHT,
			float(slot["z"]) * Z_SPACING
		)

		tile.collision_layer = 2
		tile.collision_mask = 0

		tile.set_meta("mahjong_index", i)
		tile.set_meta("mahjong_id", assigned[i])
		tile.set_meta(
			"mahjong_layer",
			int(slot["layer"])
		)

		staging.add_child(tile)

		if root != null:
			_set_scene_owner(tile, root)

	var previous: Node3D = (
		get_node_or_null(BOARD_NAME) as Node3D
	)

	if previous != null:
		remove_child(previous)
		previous.free()

	staging.name = BOARD_NAME
	source_board.visible = false
	_links = links

	if root != null:
		pass # Editor-only scene notification removed for Web compatibility.

	print(
		"ASTERHALL: Built %s (%d tiles)."
		% [NAMES[mode], total]
	)

	_building = false
	return true


func _set_scene_owner(
	node: Node,
	root: Node
) -> void:
	node.owner = root

	for child in node.get_children():
		_set_scene_owner(child, root)


# ============================================================
# GAME MENU AND PLAYING HUD
# ============================================================

func _make_style() -> StyleBoxFlat:
	var style: StyleBoxFlat = StyleBoxFlat.new()
	style.bg_color = Color(
		0.055, 0.075, 0.13, 0.97
	)
	style.border_color = Color("#C5A04B")
	style.set_border_width_all(2)
	style.set_corner_radius_all(9)
	style.content_margin_left = 14.0
	style.content_margin_right = 14.0
	style.content_margin_top = 14.0
	style.content_margin_bottom = 14.0
	return style


func _make_label(
	value: String,
	font_size: int
) -> Label:
	var label: Label = Label.new()
	label.text = value
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.add_theme_font_size_override(
		"font_size", font_size
	)
	label.add_theme_color_override(
		"font_color",
		Color("#E8DFC9")
	)
	return label


func _create_ui() -> void:
	var layer: CanvasLayer = CanvasLayer.new()
	layer.name = "MahjongMenuAndHUD"
	add_child(layer)

	# Full-screen background for the game menu.
	_menu_root = ColorRect.new()
	_menu_root.color = Color("#151D35")
	_menu_root.set_anchors_and_offsets_preset(
		Control.PRESET_FULL_RECT
	)
	layer.add_child(_menu_root)

	var center: CenterContainer = (
		CenterContainer.new()
	)
	center.set_anchors_and_offsets_preset(
		Control.PRESET_FULL_RECT
	)
	_menu_root.add_child(center)

	var menu_panel: PanelContainer = (
		PanelContainer.new()
	)
	menu_panel.custom_minimum_size = (
		Vector2(410.0, 0.0)
	)
	menu_panel.add_theme_stylebox_override(
		"panel", _make_style()
	)
	center.add_child(menu_panel)

	var menu_stack: VBoxContainer = (
		VBoxContainer.new()
	)
	menu_stack.add_theme_constant_override(
		"separation", 12
	)
	menu_panel.add_child(menu_stack)

	var title: Label = _make_label(
		"ASTERHALL UNIVERSITY",
		22
	)
	title.add_theme_color_override(
		"font_color",
		Color("#F2D79A")
	)
	title.horizontal_alignment = (
		HORIZONTAL_ALIGNMENT_CENTER
	)
	menu_stack.add_child(title)

	var subtitle: Label = _make_label(
		"MAHJONG SOLITAIRE", 19
	)
	subtitle.horizontal_alignment = (
		HORIZONTAL_ALIGNMENT_CENTER
	)
	menu_stack.add_child(subtitle)

	var question: Label = _make_label(
		"Choose your difficulty", 16
	)
	menu_stack.add_child(question)

	_menu_selector = OptionButton.new()

	for i in range(NAMES.size()):
		_menu_selector.add_item(NAMES[i], i)

	_menu_selector.select(
		clampi(preview_difficulty, 0, 5)
	)
	menu_stack.add_child(_menu_selector)

	var start_button: Button = Button.new()
	start_button.text = "Start Puzzle"
	start_button.custom_minimum_size.y = 40.0
	start_button.pressed.connect(_start_from_menu)
	menu_stack.add_child(start_button)

	_menu_message = _make_label("", 15)
	_menu_message.custom_minimum_size = (
		Vector2(370.0, 85.0)
	)
	_menu_message.horizontal_alignment = (
		HORIZONTAL_ALIGNMENT_CENTER
	)
	menu_stack.add_child(_menu_message)

	# In-game HUD on left, separate from menu.
	_play_panel = PanelContainer.new()
	_play_panel.position = Vector2(12, 12)
	_play_panel.custom_minimum_size = (
		Vector2(280.0, 0.0)
	)
	_play_panel.add_theme_stylebox_override(
		"panel", _make_style()
	)
	layer.add_child(_play_panel)

	var stack: VBoxContainer = (
		VBoxContainer.new()
	)
	stack.add_theme_constant_override(
		"separation", 8
	)
	_play_panel.add_child(stack)

	var heading: Label = _make_label(
		"ASTERHALL MAHJONG", 16
	)
	heading.add_theme_color_override(
		"font_color",
		Color("#F2D79A")
	)
	stack.add_child(heading)

	_clock = _make_label("Time: 00:00", 15)
	stack.add_child(_clock)

	_status = _make_label("", 14)
	_status.custom_minimum_size.x = 240.0
	stack.add_child(_status)

	_hint_button = Button.new()
	_hint_button.text = "Show Hint"
	_hint_button.pressed.connect(
		_on_hint_pressed
	)
	stack.add_child(_hint_button)

	var menu_button: Button = Button.new()
	menu_button.text = "Return to Menu"
	menu_button.pressed.connect(_quit_to_menu)
	stack.add_child(menu_button)

	_play_panel.visible = false


func _show_status(message: String) -> void:
	if _status == null:
		return

	var hints: String = (
		"Unlimited"
		if _hint_remaining < 0
		else str(_hint_remaining)
	)

	_status.text = (
		"%s | %d / %d remaining\n"
		+ "Hints: %s\n"
		+ "Mistakes: %d\n"
		+ "%s"
	) % [
		NAMES[_current_difficulty],
		tiles_remaining,
		COUNTS[_current_difficulty],
		hints,
		_mistake_count,
		message
	]


# ============================================================
# CAMERA - KEEP EXISTING SMOOTH ZOOM
# ============================================================

func _setup_camera() -> void:
	_game_camera = (
		get_viewport().get_camera_3d()
	)

	if _game_camera == null:
		push_error("Camera3D is missing.")
		return

	_game_camera.current = true
	_game_camera.projection = (
		Camera3D.PROJECTION_ORTHOGONAL
	)
	_game_camera.size = 17.0
	_game_camera.global_position = (
		global_position
		+ Vector3(0.0, 19.0, 13.0)
	)
	_game_camera.look_at(
		global_position
		+ Vector3(0.0, 0.8, 0.0),
		Vector3.UP
	)

	if _game_camera.get(
		"_last_tile_count"
	) != null:
		_game_camera.set(
			"_last_tile_count", -1
		)

	if _game_camera.get(
		"_initialized"
	) != null:
		_game_camera.set(
			"_initialized", false
		)


# ============================================================
# INPUT - ONLY WHILE PLAYING
# ============================================================

func _unhandled_input(
	event: InputEvent
) -> void:
	if Engine.is_editor_hint():
		return

	if _phase != GamePhase.PLAYING:
		return

	if event is InputEventKey:
		if (
			event.pressed
			and not event.echo
			and event.keycode == KEY_R
		):
			_quit_to_menu()
			return

	if event is InputEventMouseButton:
		if (
			event.pressed
			and event.button_index
			== MOUSE_BUTTON_LEFT
		):
			_pick_tile(event.position)


func _pick_tile(mouse_pos: Vector2) -> void:
	if _game_camera == null:
		return

	var ray_start: Vector3 = (
		_game_camera.project_ray_origin(mouse_pos)
	)

	var ray_end: Vector3 = (
		ray_start
		+ _game_camera.project_ray_normal(
			mouse_pos
		) * 150.0
	)

	var query: PhysicsRayQueryParameters3D = (
		PhysicsRayQueryParameters3D.create(
			ray_start, ray_end
		)
	)
	query.collision_mask = 2

	var hit: Dictionary = (
		get_world_3d().direct_space_state
		.intersect_ray(query)
	)

	if hit.is_empty():
		return

	var tile: StaticBody3D = (
		hit.get("collider") as StaticBody3D
	)

	if (
		tile != null
		and tile.has_meta("mahjong_index")
	):
		_select_tile(
			int(tile.get_meta("mahjong_index"))
		)


# ============================================================
# SELECTION WITH SUDOKU TIME PENALTIES
# ============================================================

func _select_tile(index: int) -> void:
	if not _is_free(index):
		_show_status(
			"Blocked tile. Find one with an open side."
		)
		return

	if selected_index == index:
		_lift_tile(index, false)
		selected_index = -1
		_show_status("Selection cleared.")
		return

	if selected_index < 0:
		selected_index = index
		_lift_tile(index, true)
		_show_status("Choose a matching free tile.")
		return

	var first: int = selected_index

	if _tiles_match(first, index):
		_remove_pair(first, index)
		selected_index = -1
		return

	var penalty: int = (
		MISTAKE_PENALTIES[_current_difficulty]
	)

	_elapsed += float(penalty)
	_last_clock_second = -1
	_mistake_count += 1

	_lift_tile(first, false)
	selected_index = index
	_lift_tile(index, true)

	_show_status(
		"Incorrect match! +%d seconds."
		% penalty
	)


func _lift_tile(index: int, lifted: bool) -> void:
	if index < 0 or index >= game_tiles.size():
		return

	if _removed[index]:
		return

	var tile: StaticBody3D = (
		game_tiles[index]["node"] as StaticBody3D
	)

	if tile != null:
		tile.position.y = (
			float(game_tiles[index]["layer"])
			* LAYER_HEIGHT
			+ (0.075 if lifted else 0.0)
		)


# ============================================================
# MATCHES, VICTORY, AND LOSS
# ============================================================

func _remove_pair(
	first: int,
	second: int
) -> void:
	for index in [first, second]:
		_removed[index] = true

		var data: Dictionary = game_tiles[index]
		data["removed"] = true
		game_tiles[index] = data

		var tile: StaticBody3D = (
			data["node"] as StaticBody3D
		)

		if tile != null:
			tile.queue_free()

	tiles_remaining -= 2

	if tiles_remaining <= 0:
		_finish_game("won")
		return

	if _find_match().x < 0:
		_finish_game("lost")
		return

	_show_status("Correct pair! Keep going.")


func _find_match() -> Vector2i:
	for i in range(game_tiles.size()):
		if not _is_free(i):
			continue

		for j in range(i + 1, game_tiles.size()):
			if (
				_is_free(j)
				and _tiles_match(i, j)
			):
				return Vector2i(i, j)

	return Vector2i(-1, -1)


# ============================================================
# HINTS
# ============================================================

func _on_hint_pressed() -> void:
	if _phase != GamePhase.PLAYING:
		return

	if _hint_remaining == 0:
		return

	var pair: Vector2i = _find_match()

	if pair.x < 0:
		_finish_game("lost")
		return

	if selected_index >= 0:
		_lift_tile(selected_index, false)
		selected_index = -1

	if _hint_remaining > 0:
		_hint_remaining -= 1

	_hints_used += 1

	if _hint_button != null:
		_hint_button.disabled = (
			_hint_remaining == 0
		)

	_pulse_hint(pair.x)
	_pulse_hint(pair.y)

	_show_status("Matching tiles highlighted.")


func _pulse_hint(index: int) -> void:
	var tile: StaticBody3D = (
		game_tiles[index]["node"] as StaticBody3D
	)

	if tile == null:
		return

	var base_height: float = (
		float(game_tiles[index]["layer"])
		* LAYER_HEIGHT
	)

	var tween: Tween = create_tween()
	tween.bind_node(tile)

	tween.tween_property(
		tile, "position:y",
		base_height + 0.15, 0.18
	)
	tween.tween_interval(0.75)
	tween.tween_property(
		tile, "position:y",
		base_height, 0.22
	)
