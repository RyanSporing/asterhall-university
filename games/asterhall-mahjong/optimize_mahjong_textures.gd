@tool
extends EditorScript

const TEXTURE_FOLDER: String = "res://assets/mahjong_faces/"


func _run() -> void:
	var total_before: int = 0
	var total_after: int = 0
	var optimized: int = 0
	var failed: int = 0

	print("================================")
	print("ASTERHALL TEXTURE OPTIMIZATION")
	print("================================")

	for file_name in DirAccess.get_files_at(TEXTURE_FOLDER):

		if not file_name.ends_with(".res"):
			continue

		var path: String = TEXTURE_FOLDER + file_name

		var texture := ResourceLoader.load(
			path,
			"",
			ResourceLoader.CACHE_MODE_IGNORE
		) as Texture2D

		if texture == null:
			print("Skipped: ", file_name)
			continue

		var before: int = _file_size(path)

		var result: Error = ResourceSaver.save(
			texture,
			path,
			ResourceSaver.FLAG_COMPRESS
		)

		if result != OK:
			push_error("Could not compress: " + file_name)
			failed += 1
			continue

		var after: int = _file_size(path)

		total_before += before
		total_after += after
		optimized += 1

		print(
			"%s: %.2f MB -> %.2f MB"
			% [
				file_name,
				float(before) / 1048576.0,
				float(after) / 1048576.0
			]
		)

	print("================================")
	print("TEXTURE OPTIMIZATION COMPLETE")
	print("Optimized files: ", optimized)
	print("Failed files: ", failed)

	print(
		"Original size: %.2f MB"
		% (float(total_before) / 1048576.0)
	)

	print(
		"Optimized size: %.2f MB"
		% (float(total_after) / 1048576.0)
	)

	print(
		"Total saved: %.2f MB"
		% (float(total_before - total_after) / 1048576.0)
	)

	print("================================")


func _file_size(path: String) -> int:
	var file := FileAccess.open(path, FileAccess.READ)

	if file == null:
		return 0

	var bytes: int = file.get_length()
	file.close()

	return bytes
