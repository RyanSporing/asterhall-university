
extends Camera3D

# ASTERHALL UNIVERSITY
# MAHJONG — CAMERA WITH SAFE PLAY AREA
#
# Godot 4.7.2
# Attach to the existing Camera3D.
#
# Keeps the board clear of the left HUD.
# Smoothly zooms as matching tiles disappear.
# Does not modify the Mahjong game rules.

@export var enable_auto_zoom: bool = true

@export_range(0.2, 2.0, 0.05)
var animation_duration: float = 0.70

@export_range(0.2, 5.0, 0.1)
var camera_padding: float = 1.5

@export_range(2.0, 10.0, 0.1)
var minimum_zoom_size: float = 3.8

@export_range(10.0, 30.0, 0.5)
var maximum_zoom_size: float = 25.0

# Reserve room for the Asterhall menu.
# Your current menu is approximately 280 px wide.
@export_range(0.0, 600.0, 5.0)
var reserved_left_pixels: float = 325.0

@export_range(0.0, 150.0, 1.0)
var right_margin_pixels: float = 24.0

@export_range(0.0, 150.0, 1.0)
var top_margin_pixels: float = 24.0

@export_range(0.0, 150.0, 1.0)
var bottom_margin_pixels: float = 24.0

@export var game_path: NodePath = ^"../MahjongGame"

var _last_tile_count: int = -1
var _initial_offset: Vector3 = Vector3.ZERO
var _initialized: bool = false
var _camera_tween: Tween


func _ready() -> void:
	keep_aspect = Camera3D.KEEP_HEIGHT


func _process(_delta: float) -> void:
	if not enable_auto_zoom:
		return

	var game: Node3D = (
		get_node_or_null(game_path) as Node3D
	)

	if game == null:
		return

	var data_value: Variant = game.get("game_tiles")

	if not data_value is Array:
		return

	var tiles: Array = data_value

	if tiles.is_empty():
		return

	var remaining: int = int(
		game.get("tiles_remaining")
	)

	if remaining <= 0:
		return

	# Reset correctly when the player changes
	# difficulty or starts a new puzzle.
	if not _initialized:
		if (
			_camera_tween != null
			and _camera_tween.is_running()
		):
			_camera_tween.kill()

		_initial_offset = (
			global_position - game.global_position
		)

		_initialized = true
		_last_tile_count = -1

	# Only move the camera when a pair disappears
	# or a new board is created.
	if remaining == _last_tile_count:
		return

	_last_tile_count = remaining

	_focus_on_remaining_tiles(tiles, game)


func _focus_on_remaining_tiles(
	tiles: Array,
	game: Node3D
) -> void:

	var right_axis: Vector3 = (
		global_transform.basis.x.normalized()
	)

	var up_axis: Vector3 = (
		global_transform.basis.y.normalized()
	)

	# Project the tile corners onto the camera's
	# horizontal and vertical viewing axes.
	var min_h: float = INF
	var max_h: float = -INF
	var min_v: float = INF
	var max_v: float = -INF

	var found: int = 0

	for item in tiles:
		var data: Dictionary = item

		if bool(data.get("removed", false)):
			continue

		var tile: Node3D = (
			data.get("node") as Node3D
		)

		if not is_instance_valid(tile):
			continue

		found += 1

		# Use all corners, not just tile centers.
		# This keeps the entire face on screen.
		for sx in [-0.41, 0.41]:
			for sy in [-0.065, 0.18]:
				for sz in [-0.55, 0.55]:
					var corner: Vector3 = (
						tile.to_global(
							Vector3(
								float(sx),
								float(sy),
								float(sz)
							)
						)
					)

					var horizontal: float = (
						corner.dot(right_axis)
					)

					var vertical: float = (
						corner.dot(up_axis)
					)

					min_h = minf(min_h, horizontal)
					max_h = maxf(max_h, horizontal)

					min_v = minf(min_v, vertical)
					max_v = maxf(max_v, vertical)

	if found == 0:
		return

	# Screen dimensions in pixels.
	var viewport_size: Vector2 = Vector2(
		get_viewport().get_visible_rect().size
	)

	var screen_width: float = maxf(
		viewport_size.x, 1.0
	)

	var screen_height: float = maxf(
		viewport_size.y, 1.0
	)

	# The left side is reserved for the menu.
	var safe_left: float = clampf(
		reserved_left_pixels,
		0.0,
		maxf(screen_width - 100.0, 0.0)
	)

	var safe_right: float = maxf(
		safe_left + 80.0,
		screen_width - right_margin_pixels
	)

	var safe_top: float = top_margin_pixels

	var safe_bottom: float = maxf(
		safe_top + 80.0,
		screen_height - bottom_margin_pixels
	)

	var usable_width: float = maxf(
		safe_right - safe_left, 80.0
	)

	var usable_height: float = maxf(
		safe_bottom - safe_top, 80.0
	)

	# Measure the projected world-space bounds.
	var board_width: float = max_h - min_h
	var board_height: float = max_v - min_v

	# Orthographic size represents the visible
	# height when KEEP_HEIGHT is enabled.
	# Fit the tiles inside the reserved play area,
	# not the whole screen.
	var size_for_width: float = (
		(board_width + camera_padding)
		* screen_height / usable_width
	)

	var size_for_height: float = (
		(board_height + camera_padding)
		* screen_height / usable_height
	)

	var target_size: float = clampf(
		maxf(size_for_width, size_for_height),
		minimum_zoom_size,
		maximum_zoom_size
	)

	# Determine the midpoint of remaining tiles
	# in camera-space.
	var midpoint_h: float = (
		min_h + max_h
	) * 0.5

	var midpoint_v: float = (
		min_v + max_v
	) * 0.5

	# Center them in the RIGHT-HAND play area.
	var safe_center_x: float = (
		safe_left + safe_right
	) * 0.5

	var safe_center_y: float = (
		safe_top + safe_bottom
	) * 0.5

	var horizontal_offset_px: float = (
		safe_center_x - screen_width * 0.5
	)

	var vertical_offset_px: float = (
		safe_center_y - screen_height * 0.5
	)

	# Work out the camera position needed to
	# place the tile midpoint at that pixel.
	var desired_camera_h: float = (
		midpoint_h
		- horizontal_offset_px
		* target_size / screen_height
	)

	var desired_camera_v: float = (
		midpoint_v
		+ vertical_offset_px
		* target_size / screen_height
	)

	# Keep the original viewing angle and
	# distance while adjusting screen framing.
	var base_position: Vector3 = (
		game.global_position + _initial_offset
	)

	var target_position: Vector3 = (
		base_position
		+ right_axis * (
			desired_camera_h
			- base_position.dot(right_axis)
		)
		+ up_axis * (
			desired_camera_v
			- base_position.dot(up_axis)
		)
	)

	# Smoothly transition to the new position.
	if (
		_camera_tween != null
		and _camera_tween.is_running()
	):
		_camera_tween.kill()

	_camera_tween = create_tween()
	_camera_tween.set_parallel(true)
	_camera_tween.set_trans(Tween.TRANS_SINE)
	_camera_tween.set_ease(Tween.EASE_IN_OUT)

	_camera_tween.tween_property(
		self,
		"size",
		target_size,
		animation_duration
	)

	_camera_tween.tween_property(
		self,
		"global_position",
		target_position,
		animation_duration
	)
