@tool
extends Node3D

@export var campus_model: Node3D

@export_tool_button("Build Campus Collisions")
var build_button: Callable = _build_collisions
func _ready() -> void:
	if not Engine.is_editor_hint():
		print("Starting campus collision generator...")
		_build_collisions.call_deferred()


func _build_collisions() -> void:
	if campus_model == null:
		push_warning("Assign the campus model first.")
		return

	var previous := get_node_or_null("GeneratedCollisions")

	if previous != null:
		remove_child(previous)
		previous.queue_free()

	var body := StaticBody3D.new()
	body.name = "GeneratedCollisions"
	add_child(body)
	_save_node(body)

	var solid_faces := PackedVector3Array()
	var walk_faces := PackedVector3Array()

	_collect_meshes(
		campus_model,
		0,
		body,
		solid_faces,
		walk_faces
	)

	_add_trimesh(body, "SolidObjects", solid_faces)
	_add_trimesh(body, "WalkingSurfaces", walk_faces)

	_build_staircases(body)

	# Disable our original manual Main Hall collisions.
	var legacy := get_node_or_null(
		"MainHallCollisions/MainHallBody"
	) as StaticBody3D

	if legacy != null:
		legacy.collision_layer = 0
		legacy.collision_mask = 0

	print("Asterhall campus collisions built successfully.")
	print("Solid triangles: ", solid_faces.size() / 3.0)
	print("Walking triangles: ", walk_faces.size() / 3.0)


func _collect_meshes(
	node: Node,
	group: int,
	body: StaticBody3D,
	solid_faces: PackedVector3Array,
	walk_faces: PackedVector3Array
) -> void:

	var node_name: String = str(node.name).to_lower()
	var prefix: String = node_name.substr(0, 2)

	if prefix.is_valid_int():
		if node_name.contains("assembly"):
			group = prefix.to_int()

	if node is MeshInstance3D:
		var mesh_node := node as MeshInstance3D

		if mesh_node.mesh != null:
			var mode: int = _collision_type(
				node_name,
				group
			)

			if mode != 0:
				var faces: PackedVector3Array = (
					mesh_node.mesh.get_faces()
				)

				var relative_transform: Transform3D = (
					body.global_transform.affine_inverse()
					* mesh_node.global_transform
				)

				for i in range(0, faces.size() - 2, 3):
					var a: Vector3 = relative_transform * faces[i]
					var b: Vector3 = relative_transform * faces[i + 1]
					var c: Vector3 = relative_transform * faces[i + 2]

					var normal: Vector3 = (
						(b - a).cross(c - a)
					)

					if normal.length_squared() < 0.00000001:
						continue

					if mode == 1:
						solid_faces.append(a)
						solid_faces.append(b)
						solid_faces.append(c)

					elif mode == 2:
						# Ignore vertical sidewalk edges.
						if absf(normal.normalized().y) > 0.9:
							walk_faces.append(a)
							walk_faces.append(b)
							walk_faces.append(c)

	for child in node.get_children():
		_collect_meshes(
			child,
			group,
			body,
			solid_faces,
			walk_faces
		)


func _collision_type(n: String, group: int) -> int:
	# 0 = Ignore
	# 1 = Solid collision
	# 2 = Walking surface

	# Decorative rear campus.
	if group == 17 or group == 18 or group == 19:
		return 0

	# Staircases receive separate smooth ramps.
	if _matches(n, [
		"broad_steps",
		"grand_stairs_",
		"stair_nosing"
	]):
		return 0

	# Main Hall.
	if group == 1:
		if _matches(n, [
			"perimeter_wall",
			"foundation",
			"__windows_",
			"front_entrance_column",
			"stair_stone_balustrade",
			"upper_landing",
			"entrance_lantern_base"
		]):
			return 1

	# Community Park.
	if group == 2:
		if n.contains("circular_terrace"):
			return 2

		if _matches(n, [
			"ivory_columns",
			"outdoor_game_tables",
			"outdoor_table_bases",
			"fountain_ivory_basins",
			"fountain_pedestal"
		]):
			return 1

	# Remaining main buildings.
	if group >= 3 and group <= 8:
		if _matches(n, [
			"ivory_main_structure",
			"octagonal_ivory_structure",
			"ivory_wall",
			"wing_walls",
			"foundation",
			"navy_double_doors",
			"stone_pilasters",
			"rhythm_pillars",
			"entrance_columns",
			"portico_columns",
			"paired_classroom_projections",
			"stair_balustrades"
		]):
			return 1

	# Sidewalks and courtyard.
	if _matches(n, [
		"continuous_stone_sidewalk",
		"promenade_stone_paving",
		"approach_stone_paving",
		"circular_ivory_pavers",
		"alternating_stone_radial_pavers",
		"continuous_outer_circular_walk",
		"central_axis_paving",
		"midnightblue_compass_disc",
		"pond_north_viewing_paver__plaza"
	]):
		return 2

	# Gate, benches, trees and major decorations.
	if _matches(n, [
		"grand_stone_pylons",
		"perimeter_ivory_stone_walls",
		"perimeter_buttresses",
		"gate_open_grilles",
		"benchsupports",
		"benchbacks",
		"benchseats",
		"tree_trunks",
		"trees_wood",
		"raised_flowerbed_edge",
		"planters_ivory_raised_edges",
		"flowerbeds_ivory",
		"gold_lamp_posts",
		"continuous_evergreen_hedge"
	]):
		return 1

	return 0


func _matches(n: String, words: Array) -> bool:
	for word in words:
		if n.contains(str(word)):
			return true

	return false


func _add_trimesh(
	body: StaticBody3D,
	shape_name: String,
	faces: PackedVector3Array
) -> void:

	if faces.is_empty():
		return

	var shape := ConcavePolygonShape3D.new()
	shape.set_faces(faces)
	shape.backface_collision = true

	var collision := CollisionShape3D.new()
	collision.name = shape_name
	collision.shape = shape

	body.add_child(collision)
	_save_node(collision)


func _build_staircases(body: StaticBody3D) -> void:
	# Main Hall
	_add_stair_ramp(
		body, "MainHallRamp",
		Vector3(-147, 0, 35), 44.0,
		17.9, 13.0, 11.78,
		11.0, 7.4, 1.2
	)

	# Academic Wing
	_add_stair_ramp(
		body, "AcademicWingRamp",
		Vector3(-69, 0, -25), 26.0,
		14.83, 10.63, 9.7,
		9.1, 7.9, 1.54
	)

	# Residence Hall
	_add_stair_ramp(
		body, "ResidenceHallRamp",
		Vector3(-27.5, 0, -37), 14.0,
		15.33, 11.13, 10.2,
		9.1, 7.9, 1.54
	)

	# Student Commons
	_add_stair_ramp(
		body, "StudentCommonsRamp",
		Vector3(15.5, 0, -40), -2.0,
		20.23, 16.03, 14.5,
		10.0, 8.8, 1.54
	)

	# Clubs Building
	_add_stair_ramp(
		body, "ClubsBuildingRamp",
		Vector3(59.5, 0, -36), -14.0,
		14.58, 10.38, 9.5,
		9.1, 7.9, 1.54
	)

	# Competitive Division
	_add_stair_ramp(
		body, "CompetitiveDivisionRamp",
		Vector3(100.5, 0, -14), -29.0,
		20.63, 16.43, 15.2,
		10.1, 8.9, 1.54
	)

	# Puzzle Library
	_add_stair_ramp(
		body, "PuzzleLibraryRamp",
		Vector3(140, 0, 34), -46.0,
		17.53, 13.33, 11.9,
		10.2, 9.0, 1.54
	)


func _add_stair_ramp(
	body: StaticBody3D,
	ramp_name: String,
	origin: Vector3,
	yaw: float,
	front: float,
	top: float,
	back: float,
	bottom_width: float,
	top_width: float,
	height: float
) -> void:

	# Sloped walking surface.
	_add_wedge(
		body, ramp_name,
		origin, yaw,
		front, top,
		bottom_width, top_width,
		0.0, height
	)

	# Flat upper landing.
	_add_wedge(
		body, ramp_name + "_Landing",
		origin, yaw,
		top, back - 0.15,
		top_width, top_width,
		height, height
	)


func _add_wedge(
	body: StaticBody3D,
	shape_name: String,
	origin: Vector3,
	yaw: float,
	front: float,
	back: float,
	front_width: float,
	back_width: float,
	front_height: float,
	back_height: float
) -> void:

	var points := PackedVector3Array([
		Vector3(-front_width / 2.0, -0.2, front),
		Vector3(front_width / 2.0, -0.2, front),
		Vector3(-back_width / 2.0, -0.2, back),
		Vector3(back_width / 2.0, -0.2, back),

		Vector3(-front_width / 2.0, front_height, front),
		Vector3(front_width / 2.0, front_height, front),
		Vector3(-back_width / 2.0, back_height, back),
		Vector3(back_width / 2.0, back_height, back)
	])

	var transform_to_body: Transform3D = (
		body.global_transform.affine_inverse()
		* campus_model.global_transform
	)

	for i in range(points.size()):
		points[i] = transform_to_body * (
			origin + points[i].rotated(
				Vector3.UP,
				deg_to_rad(yaw)
			)
		)

	var shape := ConvexPolygonShape3D.new()
	shape.points = points

	var collision := CollisionShape3D.new()
	collision.name = shape_name
	collision.shape = shape

	body.add_child(collision)
	_save_node(collision)


func _build_boundaries(body: StaticBody3D) -> void:
	_add_boundary(
		body, "RearBoundary",
		Vector3(0, 10, -69.5),
		Vector3(348, 22, 1)
	)

	_add_boundary(
		body, "LeftBoundary",
		Vector3(-172, 10, 27.5),
		Vector3(1, 22, 197)
	)

	_add_boundary(
		body, "RightBoundary",
		Vector3(172, 10, 27.5),
		Vector3(1, 22, 197)
	)

	_add_boundary(
		body, "FrontBoundary",
		Vector3(0, 10, 125),
		Vector3(348, 22, 1)
	)

func _add_boundary(
	body: StaticBody3D,
	boundary_name: String,
	location: Vector3,
	dimensions: Vector3
) -> void:

	var shape := BoxShape3D.new()
	shape.size = dimensions

	var collision := CollisionShape3D.new()
	collision.name = boundary_name
	collision.shape = shape

	body.add_child(collision)

	collision.position = body.to_local(
		campus_model.to_global(location)
	)

	_save_node(collision)


func _save_node(node: Node) -> void:
	if Engine.is_editor_hint():
		var scene_root := get_tree().edited_scene_root

		if scene_root != null:
			node.owner = scene_root
