extends CharacterBody3D

@export var walk_speed: float = 5.0
@export var run_speed: float = 9.0
@export var acceleration: float = 20.0
@export var gravity: float = 9.8
@export var mouse_sensitivity: float = 0.003
@export var zoom_speed: float = 0.5
@export var max_step_height: float = 0.45
@onready var camera_pivot: Node3D = $CameraPivot
@onready var spring_arm: SpringArm3D = $CameraPivot/SpringArm3D
@onready var character_visual: Node3D = $CharacterVisual
@export var character_turn_speed: float = 12.0
func _ready() -> void:
	spring_arm.add_excluded_object(get_rid())
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

	floor_snap_length = 0.5
	floor_constant_speed = true
	_apply_camera_settings()

		# Return from the Puzzle Library.
	if OS.has_feature("web"):
		var returning_from_library: bool = bool(
			JavaScriptBridge.eval(
				"new URLSearchParams(window.location.search).get('spawn') === 'library' ? 1 : 0"
			)
		)

		if returning_from_library:
			global_position = Vector3(124.5, 2.0, 49.0)
			camera_pivot.rotation.y = deg_to_rad(-46.0)
			velocity = Vector3.ZERO

func _input(event: InputEvent) -> void:
	if event is InputEventMouseMotion:
		if Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
			camera_pivot.rotation.y -= event.relative.x * mouse_sensitivity
			camera_pivot.rotation.x -= event.relative.y * mouse_sensitivity

			camera_pivot.rotation.x = clampf(
				camera_pivot.rotation.x,
				deg_to_rad(-65.0),
				deg_to_rad(10.0)
			)

	if event is InputEventMouseButton and event.pressed:
		if event.button_index == MOUSE_BUTTON_LEFT:
			_apply_camera_settings()
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

		if event.button_index == MOUSE_BUTTON_WHEEL_UP and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
			spring_arm.spring_length = clampf(
				spring_arm.spring_length - zoom_speed,
				2.5, 12.0
			)

		if event.button_index == MOUSE_BUTTON_WHEEL_DOWN and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
			spring_arm.spring_length = clampf(
				spring_arm.spring_length + zoom_speed,
				2.5, 12.0
			)

			# Open Student Profile with Tab.
	if event is InputEventKey:
		if event.pressed and not event.echo:
			if event.physical_keycode == KEY_TAB:
				if OS.has_feature("web"):
					Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

					JavaScriptBridge.eval(
						"window.parent.postMessage({type: 'asterhall-toggle-profile'}, window.location.origin)"
					)

					get_viewport().set_input_as_handled()
					return

	# Escape remains a fallback.
	if event.is_action_pressed("ui_cancel"):
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func _physics_process(delta: float) -> void:
	if not is_on_floor():
		velocity.y -= gravity * delta

	var input_direction := Vector2.ZERO

	if Input.is_physical_key_pressed(KEY_W):
		input_direction.y -= 1.0

	if Input.is_physical_key_pressed(KEY_S):
		input_direction.y += 1.0

	if Input.is_physical_key_pressed(KEY_A):
		input_direction.x -= 1.0

	if Input.is_physical_key_pressed(KEY_D):
		input_direction.x += 1.0

	input_direction = input_direction.normalized()

	var direction := Vector3(
		input_direction.x,
		0.0,
		input_direction.y
	)

	direction = direction.rotated(
		Vector3.UP,
		camera_pivot.rotation.y
	)
# Turn the character toward the movement direction.
	if direction.length_squared() > 0.001:
		var target_rotation: float = atan2(
			direction.x,
			direction.z
		)

		character_visual.rotation.y = lerp_angle(
			character_visual.rotation.y,
			target_rotation,
			clampf(character_turn_speed * delta, 0.0, 1.0)
		)
	var speed: float = walk_speed

	if Input.is_physical_key_pressed(KEY_SHIFT):
		speed = run_speed

	velocity.x = move_toward(
		velocity.x,
		direction.x * speed,
		acceleration * delta
	)

	velocity.z = move_toward(
		velocity.z,
		direction.z * speed,
		acceleration * delta
	)

	if not _try_step_up(delta):
		move_and_slide()

func _try_step_up(delta: float) -> bool:
	if not is_on_floor():
		return false

	var motion := Vector3(
		velocity.x,
		0.0,
		velocity.z
	) * delta

	if motion.length_squared() < 0.000001:
		return false

	var start: Transform3D = global_transform

	# Only attempt a step when something blocks movement.
	if not test_move(start, motion):
		return false

	# Check for clearance above the player.
	var up_motion: Vector3 = Vector3.UP * max_step_height

	if test_move(start, up_motion):
		return false

	var raised: Transform3D = start
	raised.origin += up_motion

	# Check whether we can move over the raised edge.
	var forward: Vector3 = motion.normalized() * maxf(
		motion.length(), 0.22
	)

	if test_move(raised, forward):
		return false

	raised.origin += forward

	# Find the walking surface below us.
	var landing := KinematicCollision3D.new()

	var down_motion: Vector3 = Vector3.DOWN * (
	max_step_height + 0.1
	)

	if not test_move(raised, down_motion, landing):
		return false

	# Make sure the surface is walkable.
	if landing.get_normal().dot(Vector3.UP) < cos(floor_max_angle):
		return false

	raised.origin += landing.get_travel()

	var rise: float = raised.origin.y - start.origin.y

	if rise <= 0.01 or rise > max_step_height:
		return false

	global_transform = raised
	velocity.y = 0.0

	return true
func _apply_camera_settings() -> void:
	print("ASTERHALL: Camera settings function called")
	if not OS.has_feature("web"):
		return

	var sensitivity = JavaScriptBridge.eval(
		"""(() => {
			try {
				const settings = JSON.parse(
					localStorage.getItem("asterhall_settings_v1") || "{}"
				);
				return Number(settings.cameraSensitivity ?? 50);
			} catch {
				return 50;
			}
		})()"""
	)

	if sensitivity != null:
		mouse_sensitivity = lerpf(
			0.0005,
			0.0055,
			clampf(float(sensitivity), 0.0, 100.0) / 100.0
		)
		print("ASTERHALL — Camera sensitivity: ", mouse_sensitivity)
