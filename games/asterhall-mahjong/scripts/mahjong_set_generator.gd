
@tool
extends Node3D

# Asterhall Mahjong — 42 permanent source tile models.
# Attach to MahjongBoard. Does not modify the PNG atlas.

@export var build_with_checkbox: bool = false

const COLLECTION_NAME: String = "AsterhallTileCollection"
const ATLAS: Texture2D = preload("res://assets/mahjong_faces/asterhall_faces_atlas.png")
const TEX_DIR: String = "res://assets/mahjong_faces/"
const CELL_W: int = 512
const CELL_H: int = 704

var _building: bool = false
var _navy: StandardMaterial3D
var _gold: StandardMaterial3D
var _ivory: StandardMaterial3D
var _underside: StandardMaterial3D


func _enter_tree() -> void:
	if Engine.is_editor_hint():
		set_process(true)


func _process(_delta: float) -> void:
	if Engine.is_editor_hint() and build_with_checkbox:
		build_with_checkbox = false
		call_deferred("_build_collection", true)


func _ready() -> void:
	if not Engine.is_editor_hint():
		ensure_collection()


func ensure_collection() -> bool:
	var collection: Node3D = get_node_or_null(
		COLLECTION_NAME
	) as Node3D

	if collection != null and collection.get_child_count() == 42:
		return true

	return _build_collection(false)


# ============================================================
# GENERATE THE COMPLETE COLLECTION
# ============================================================

func _build_collection(force: bool = false) -> bool:
	if _building:
		return false

	_building = true

	var root: Node = null

	if Engine.is_editor_hint():
		root = get_tree().edited_scene_root

		if root == null:
			push_error(
				"Save MahjongMain.tscn before building."
			)
			_building = false
			return false

	var atlas_image: Image = ATLAS.get_image()

	if (
		atlas_image == null
		or atlas_image.get_width() != 4608
		or atlas_image.get_height() != 3520
	):
		push_error(
			"Mahjong atlas must be 4608 x 3520 pixels."
		)
		_building = false
		return false

	var existing: Node3D = get_node_or_null(
		COLLECTION_NAME
	) as Node3D

	if (
		not force
		and existing != null
		and existing.get_child_count() == 42
	):
		_building = false
		return true

	_make_materials()

	var specs: Array[Dictionary] = _tile_specs()
	var textures: Array[Texture2D] = []

	for spec in specs:
		var texture: Texture2D = _face_texture(
			atlas_image,
			spec
		)

		if texture == null:
			push_error(
				"Could not produce texture: " +
				str(spec["id"])
			)
			_building = false
			return false

		textures.append(texture)

	# Replace only the old source collection.
	if existing != null:
		remove_child(existing)
		existing.free()

	var collection: Node3D = Node3D.new()
	collection.name = COLLECTION_NAME
	add_child(collection)

	if root != null:
		collection.owner = root

	for i in range(specs.size()):
		var tile: StaticBody3D = _new_tile(
			str(specs[i]["id"]),
			textures[i]
		)

		var col_number: int = i % 9
		var row_number: int = int(
			floor(float(i) / 9.0)
		)

		tile.position = Vector3(
			(float(col_number) - 4.0) * 0.95,
			0.0,
			(float(row_number) - 2.0) * 1.23
		)

		collection.add_child(tile)

		if root != null:
			_set_owners(tile, root)

	if root != null:
		pass # Editor-only scene notification removed for Web compatibility.

	print(
		"ASTERHALL: Restored 42 source Mahjong tiles."
	)

	_building = false
	return true


# ============================================================
# ALL 42 TRADITIONAL TILE DESIGNS
# ============================================================

func _tile_specs() -> Array[Dictionary]:
	var specs: Array[Dictionary] = []

	for n in range(9):
		specs.append({
			"id": "bamboo_%d" % (n + 1),
			"row": 0,
			"col": n
		})

	for n in range(9):
		specs.append({
			"id": "dots_%d" % (n + 1),
			"row": 1,
			"col": n
		})

	for n in range(9):
		specs.append({
			"id": "characters_%d" % (n + 1),
			"row": 2,
			"col": n
		})

	var winds: Array[String] = [
		"east", "south", "west", "north"
	]

	for n in range(4):
		specs.append({
			"id": "wind_" + winds[n],
			"row": 3,
			"col": n
		})

	var dragons: Array[String] = [
		"red", "green", "white"
	]

	for n in range(3):
		specs.append({
			"id": "dragon_" + dragons[n],
			"row": 3,
			"col": n + 5
		})

	var flowers: Array[String] = [
		"plum", "orchid",
		"chrysanthemum", "bamboo"
	]

	for n in range(4):
		specs.append({
			"id": "flower_%d_%s" % [
				n + 1,
				flowers[n]
			],
			"row": 4,
			"col": n
		})

	var seasons: Array[String] = [
		"spring", "summer", "autumn", "winter"
	]

	for n in range(4):
		specs.append({
			"id": "season_%d_%s" % [
				n + 1,
				seasons[n]
			],
			"row": 4,
			"col": n + 5
		})

	return specs


# ============================================================
# LOAD THE APPROVED FACE ARTWORK
# ============================================================

func _face_texture(
	atlas_image: Image,
	spec: Dictionary
) -> Texture2D:

	var face_id: String = str(spec["id"])
	var row_index: int = int(spec["row"])
	var col_index: int = int(spec["col"])

	# Prefer the existing improved Bamboo/Dots art.
	var improved_path: String = (
		TEX_DIR + face_id + "_readable.res"
	)

	if (
		row_index < 2
		and ResourceLoader.exists(improved_path)
	):
		var improved: Texture2D = load(
			improved_path
		) as Texture2D

		if improved != null:
			return improved

	var generated_path: String = (
		TEX_DIR +
		"asterhall_source_" +
		face_id +
		".res"
	)

	if ResourceLoader.exists(generated_path):
		var cached: Texture2D = load(
			generated_path
		) as Texture2D

		if cached != null:
			return cached

	var crop: Image = atlas_image.get_region(
		Rect2i(
			col_index * CELL_W,
			row_index * CELL_H,
			CELL_W,
			CELL_H
		)
	)

	crop.convert(Image.FORMAT_RGBA8)

	if row_index < 2:
		crop = _make_readable(
			crop,
			row_index,
			col_index + 1
		)

	crop.generate_mipmaps()

	var texture: Texture2D = (
		ImageTexture.create_from_image(crop)
	)

	# Save persistent textures when building
	# in Godot's editor.
	if Engine.is_editor_hint():
		var saved: Error = ResourceSaver.save(
			texture,
			generated_path
		)

		if saved == OK:
			var external: Texture2D = load(
				generated_path
			) as Texture2D

			if external != null:
				return external

	return texture


# ============================================================
# PRESERVE BAMBOO / DOTS IMPROVEMENTS
# ============================================================

func _make_readable(
	original: Image,
	row_index: int,
	number: int
) -> Image:

	var used: Rect2i = original.get_used_rect()

	if used.size.x <= 0 or used.size.y <= 0:
		return original

	var symbol: Image = original.get_region(used)
	var target: Vector2i = Vector2i(350, 560)

	if row_index == 0:
		if number == 1:
			target = Vector2i(435, 465)
		elif number == 2:
			target = Vector2i(135, 580)
	else:
		if number == 1:
			target = Vector2i(350, 350)
		elif number == 2:
			target = Vector2i(205, 540)
		else:
			target = Vector2i(382, 555)

	symbol.resize(
		target.x,
		target.y,
		Image.INTERPOLATE_LANCZOS
	)

	var output: Image = Image.create_empty(
		CELL_W,
		CELL_H,
		false,
		Image.FORMAT_RGBA8
	)

	output.fill(Color(0.0, 0.0, 0.0, 0.0))

	var paste_offset: Vector2i = Vector2i(
		roundi(
			float(CELL_W - target.x) / 2.0
		),
		roundi(
			float(CELL_H - target.y) / 2.0
		)
	)

	output.blit_rect(
		symbol,
		Rect2i(Vector2i.ZERO, target),
		paste_offset
	)

	output.adjust_bcs(1.0, 1.14, 1.15)

	return output


# ============================================================
# MATERIALS
# ============================================================

func _make_materials() -> void:
	_navy = _color_mat(
		Color("#263D60"), 0.30, 0.30
	)

	_gold = _color_mat(
		Color("#C5A04B"), 0.74, 0.23
	)

	_ivory = _color_mat(
		Color("#E8DFC9"), 0.08, 0.68
	)

	_underside = _color_mat(
		Color("#172B46"), 0.22, 0.38
	)


func _color_mat(
	color_value: Color,
	metal: float,
	rough: float
) -> StandardMaterial3D:

	var mat: StandardMaterial3D = (
		StandardMaterial3D.new()
	)

	mat.albedo_color = color_value
	mat.metallic = metal
	mat.roughness = rough
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED

	return mat


# ============================================================
# BUILD ONE COMPLETE 3D TILE
# ============================================================


func _new_tile(
	tile_id: String,
	face_texture: Texture2D
) -> StaticBody3D:

	var tile: StaticBody3D = StaticBody3D.new()
	tile.name = tile_id
	tile.collision_layer = 1
	tile.collision_mask = 0

	# Slimmer midnight-blue body.
	_add_slab(
		tile, "NavyBody",
		0.80, 1.08,
		-0.04, 0.305,
		0.075, _navy
	)

	# Preserve approved antique-gold rim.
	_add_slab(
		tile, "GoldUpperRim",
		0.805, 1.085,
		0.305, 0.335,
		0.072, _gold
	)

	# Preserve smooth ivory inset.
	_add_slab(
		tile, "IvoryInset",
		0.745, 1.025,
		0.333, 0.348,
		0.063, _ivory
	)

	# Approved face artwork — unchanged.
	var art: MeshInstance3D = MeshInstance3D.new()
	art.name = "FaceArtwork"

	var quad: QuadMesh = QuadMesh.new()
	quad.size = Vector2(0.70, 0.97)

	art.mesh = quad
	art.rotation_degrees.x = -90.0
	art.position.y = 0.352

	var ink: StandardMaterial3D = (
		StandardMaterial3D.new()
	)

	ink.albedo_color = Color.WHITE
	ink.albedo_texture = face_texture
	ink.transparency = (
		BaseMaterial3D.TRANSPARENCY_ALPHA
	)
	ink.cull_mode = BaseMaterial3D.CULL_DISABLED
	ink.shading_mode = (
		BaseMaterial3D.SHADING_MODE_UNSHADED
	)
	ink.texture_filter = (
		BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	)

	art.material_override = ink
	tile.add_child(art)

	# Preserve gold corner details.
	for xx in [-0.334, 0.334]:
		for zz in [-0.476, 0.476]:
			var pin: MeshInstance3D = MeshInstance3D.new()
			pin.name = "GoldCornerPin"

			var sphere: SphereMesh = SphereMesh.new()
			sphere.radius = 0.014
			sphere.height = 0.028

			pin.mesh = sphere
			pin.material_override = _gold

			pin.position = Vector3(
				float(xx),
				0.350,
				float(zz)
			)

			tile.add_child(pin)

	# Decorative back medallion moved upward
	# to follow the slimmer tile body.
	var medallion: MeshInstance3D = MeshInstance3D.new()
	medallion.name = "BackGoldMedallion"

	var disk: CylinderMesh = CylinderMesh.new()
	disk.top_radius = 0.21
	disk.bottom_radius = 0.21
	disk.height = 0.018

	medallion.mesh = disk
	medallion.material_override = _gold
	medallion.position.y = -0.050
	tile.add_child(medallion)

	var center: MeshInstance3D = MeshInstance3D.new()
	center.name = "BackNavyInset"

	var small_disk: CylinderMesh = CylinderMesh.new()
	small_disk.top_radius = 0.175
	small_disk.bottom_radius = 0.175
	small_disk.height = 0.018

	center.mesh = small_disk
	center.material_override = _underside
	center.position.y = -0.065
	tile.add_child(center)

	# Slimmer collision box, correctly centered.
	var collision: CollisionShape3D = (
		CollisionShape3D.new()
	)

	collision.name = "TileCollision"

	var box_shape: BoxShape3D = BoxShape3D.new()
	box_shape.size = Vector3(
		0.80,
		0.42,
		1.08
	)

	collision.shape = box_shape
	collision.position.y = 0.14
	tile.add_child(collision)

	return tile

# ============================================================
# ROUNDED 3D TILE GEOMETRY
# ============================================================

func _add_slab(
	parent: Node3D,
	piece_name: String,
	width_value: float,
	depth_value: float,
	bottom: float,
	top: float,
	radius: float,
	material_value: Material
) -> void:

	var visual: MeshInstance3D = (
		MeshInstance3D.new()
	)

	visual.name = piece_name

	visual.mesh = _rounded_prism(
		width_value,
		depth_value,
		bottom,
		top,
		radius
	)

	visual.material_override = material_value
	parent.add_child(visual)


func _rounded_prism(
	width_value: float,
	depth_value: float,
	bottom: float,
	top: float,
	radius: float
) -> ArrayMesh:

	var half_x: float = width_value * 0.5
	var half_z: float = depth_value * 0.5

	var centers: Array[Vector2] = [
		Vector2(
			half_x - radius,
			half_z - radius
		),
		Vector2(
			-half_x + radius,
			half_z - radius
		),
		Vector2(
			-half_x + radius,
			-half_z + radius
		),
		Vector2(
			half_x - radius,
			-half_z + radius
		)
	]

	var outline: Array[Vector2] = []

	for corner in range(4):
		for step in range(9):

			var angle: float = deg_to_rad(
				float(corner) * 90.0 +
				float(step) * 11.25
			)

			outline.append(
				centers[corner] +
				Vector2(
					cos(angle),
					sin(angle)
				) * radius
			)

	var builder: SurfaceTool = SurfaceTool.new()
	builder.begin(Mesh.PRIMITIVE_TRIANGLES)

	for i in range(outline.size()):
		var j: int = (i + 1) % outline.size()

		var a: Vector2 = outline[i]
		var b: Vector2 = outline[j]

		var a_top: Vector3 = Vector3(
			a.x, top, a.y
		)

		var b_top: Vector3 = Vector3(
			b.x, top, b.y
		)

		var a_bottom: Vector3 = Vector3(
			a.x, bottom, a.y
		)

		var b_bottom: Vector3 = Vector3(
			b.x, bottom, b.y
		)

		_add_triangle(
			builder,
			Vector3(0.0, top, 0.0),
			a_top, b_top,
			Vector3.UP
		)

		_add_triangle(
			builder,
			Vector3(0.0, bottom, 0.0),
			b_bottom, a_bottom,
			Vector3.DOWN
		)

		var edge: Vector2 = b - a

		var outward: Vector3 = Vector3(
			edge.y,
			0.0,
			-edge.x
		).normalized()

		_add_triangle(
			builder,
			a_bottom,
			b_bottom,
			a_top,
			outward
		)

		_add_triangle(
			builder,
			a_top,
			b_bottom,
			b_top,
			outward
		)

	return builder.commit()


func _add_triangle(
	builder: SurfaceTool,
	a: Vector3,
	b: Vector3,
	c: Vector3,
	normal_value: Vector3
) -> void:

	builder.set_normal(normal_value)
	builder.add_vertex(a)
	builder.add_vertex(b)
	builder.add_vertex(c)


# ============================================================
# SAVE NODES TO THE GODOT EDITOR SCENE
# ============================================================

func _set_owners(
	node: Node,
	scene_root: Node
) -> void:

	node.owner = scene_root

	for child in node.get_children():
		_set_owners(child, scene_root)
