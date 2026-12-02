extends Camera3D

@export var move_speed: float = 20.0
@export var sprint_multiplier: float = 3.0
@export var mouse_sensitivity: float = 0.002

var looking: bool = false


func _input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_RIGHT:
			looking = event.pressed

			if looking:
				Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
			else:
				Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

	if event is InputEventMouseMotion and looking:
		rotation.y -= event.relative.x * mouse_sensitivity
		rotation.x -= event.relative.y * mouse_sensitivity
		rotation.x = clampf(
			rotation.x,
			deg_to_rad(-89.0),
			deg_to_rad(89.0)
		)

	if event.is_action_pressed("ui_cancel"):
		looking = false
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _process(delta: float) -> void:
	var direction := Vector3.ZERO
	var speed := move_speed

	if Input.is_physical_key_pressed(KEY_SHIFT):
		speed *= sprint_multiplier

	if Input.is_physical_key_pressed(KEY_W):
		direction -= global_transform.basis.z

	if Input.is_physical_key_pressed(KEY_S):
		direction += global_transform.basis.z

	if Input.is_physical_key_pressed(KEY_A):
		direction -= global_transform.basis.x

	if Input.is_physical_key_pressed(KEY_D):
		direction += global_transform.basis.x

	if Input.is_physical_key_pressed(KEY_E):
		direction += Vector3.UP

	if Input.is_physical_key_pressed(KEY_Q):
		direction += Vector3.DOWN

	if direction.length_squared() > 0.0:
		global_position += direction.normalized() * speed * delta
