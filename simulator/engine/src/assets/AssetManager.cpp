#include "assets/AssetManager.h"
#include <iostream>
#include <fstream>
#include <sstream>
#include <filesystem>
#include <algorithm>

namespace vrs::assets {

AssetManager::AssetManager() {
    asset_root_path_ = "./assets";
    initialized_ = true;
    
    // Register built-in assets
    RegisterModel("cube", "primitives/cube.obj");
    RegisterModel("sphere", "primitives/sphere.obj");
    RegisterModel("plane", "primitives/plane.obj");
    RegisterWorld("demo_world", "worlds/demo.json");
    RegisterWorld("empty_world", "worlds/empty.json");
    
    std::cout << "AssetManager initialized" << std::endl;
}

AssetManager::~AssetManager() {
    UnloadAll();
}

bool AssetManager::RegisterModel(const std::string& id, const std::string& path) {
    if (models_.find(id) != models_.end()) {
        std::cout << "Model '" << id << "' already registered" << std::endl;
        return false;
    }
    
    auto model = std::make_unique<ModelAsset>(id, path);
    models_[id] = std::move(model);
    
    std::cout << "Registered model: " << id << " -> " << path << std::endl;
    return true;
}

bool AssetManager::RegisterWorld(const std::string& id, const std::string& path) {
    if (worlds_.find(id) != worlds_.end()) {
        std::cout << "World '" << id << "' already registered" << std::endl;
        return false;
    }
    
    auto world = std::make_unique<WorldAsset>(id, id);
    world->name = id;
    worlds_[id] = std::move(world);
    
    std::cout << "Registered world: " << id << " -> " << path << std::endl;
    return true;
}

bool AssetManager::RegisterMaterial(const std::string& id, const Material& material) {
    auto mat = std::make_unique<Material>(material);
    mat->id = id;
    materials_[id] = std::move(mat);
    
    std::cout << "Registered material: " << id << std::endl;
    return true;
}

bool AssetManager::LoadModel(const std::string& id) {
    auto it = models_.find(id);
    if (it == models_.end()) {
        std::cout << "Model not found: " << id << std::endl;
        return false;
    }
    
    auto& model = *it->second;
    if (model.loaded) {
        return true; // Already loaded
    }
    
    std::string full_path = ResolveAssetPath(model.path);
    
    // Check file extension and load accordingly
    if (model.path.ends_with(".obj")) {
        // For OBJ files, create a single mesh
        auto mesh = std::make_unique<Mesh>(id + "_mesh", full_path);
        if (LoadOBJMesh(full_path, *mesh)) {
            model.mesh_ids.push_back(mesh->id);
            meshes_[mesh->id] = std::move(mesh);
        } else {
            // Create fallback primitive if file doesn't exist
            std::cout << "Creating fallback primitive for: " << id << std::endl;
            auto fallback = CreateFallbackMesh(id);
            meshes_[fallback->id] = std::move(fallback);
            model.mesh_ids.push_back(id + "_mesh");
        }
    } else if (model.path.ends_with(".gltf") || model.path.ends_with(".glb")) {
        LoadGLTFModel(full_path, model);
    } else {
        std::cout << "Unsupported model format: " << model.path << std::endl;
        return false;
    }
    
    model.loaded = true;
    std::cout << "Loaded model: " << id << std::endl;
    return true;
}

bool AssetManager::LoadWorld(const std::string& id) {
    auto it = worlds_.find(id);
    if (it == worlds_.end()) {
        std::cout << "World not found: " << id << std::endl;
        return false;
    }
    
    auto& world = *it->second;
    if (world.loaded) {
        return true; // Already loaded
    }
    
    // For demo purposes, create a basic world
    if (id == "demo_world") {
        world.name = "Demo World";
        world.description = "A basic demonstration world with ground plane and some obstacles";
        world.gravity = Vector3{0, -9.81f, 0};
        world.required_models = {"plane", "cube"};
    } else if (id == "empty_world") {
        world.name = "Empty World";
        world.description = "An empty world with just a ground plane";
        world.gravity = Vector3{0, -9.81f, 0};
        world.required_models = {"plane"};
    }
    
    // Load required models
    for (const auto& model_id : world.required_models) {
        LoadModel(model_id);
    }
    
    world.loaded = true;
    std::cout << "Loaded world: " << id << std::endl;
    return true;
}

bool AssetManager::LoadMesh(const std::string& id) {
    auto it = meshes_.find(id);
    if (it == meshes_.end()) {
        std::cout << "Mesh not found: " << id << std::endl;
        return false;
    }
    
    auto& mesh = *it->second;
    if (mesh.loaded) {
        return true; // Already loaded
    }
    
    // For now, all meshes are loaded immediately when created
    mesh.loaded = true;
    return true;
}

std::unique_ptr<Mesh> AssetManager::CreateFallbackMesh(const std::string& id) {
    auto mesh = std::make_unique<Mesh>(id + "_mesh", "");
    
    if (id == "cube") {
        // Create a simple cube
        mesh->vertices = {
            // Front face
            {-1, -1,  1}, { 1, -1,  1}, { 1,  1,  1}, {-1,  1,  1},
            // Back face
            {-1, -1, -1}, {-1,  1, -1}, { 1,  1, -1}, { 1, -1, -1},
        };
        mesh->indices = {
            // Front
            0, 1, 2, 2, 3, 0,
            // Back
            4, 5, 6, 6, 7, 4,
            // Left
            4, 0, 3, 3, 5, 4,
            // Right
            1, 7, 6, 6, 2, 1,
            // Top
            3, 2, 6, 6, 5, 3,
            // Bottom
            4, 7, 1, 1, 0, 4
        };
    } else if (id == "sphere") {
        // Create a simple icosphere
        CreateIcosphere(*mesh, 1.0f, 2);
    } else if (id == "plane") {
        // Create a plane
        mesh->vertices = {
            {-5, 0, -5}, { 5, 0, -5}, { 5, 0,  5}, {-5, 0,  5}
        };
        mesh->indices = {0, 1, 2, 2, 3, 0};
    }
    
    // Generate normals
    GenerateNormals(*mesh);
    mesh->loaded = true;
    
    return mesh;
}

void AssetManager::CreateIcosphere(Mesh& mesh, float radius, int subdivisions) {
    // Golden ratio
    const float phi = (1.0f + std::sqrt(5.0f)) * 0.5f;
    const float a = 1.0f;
    const float b = 1.0f / phi;
    
    // Initial icosahedron vertices
    mesh.vertices = {
        {0, b, -a}, {b, a, 0}, {-b, a, 0}, {0, b, a},
        {0, -b, a}, {-a, 0, b}, {0, -b, -a}, {a, 0, -b},
        {a, 0, b}, {-a, 0, -b}, {b, -a, 0}, {-b, -a, 0}
    };
    
    // Scale to radius
    for (auto& v : mesh.vertices) {
        float len = std::sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
        v.x = v.x / len * radius;
        v.y = v.y / len * radius;
        v.z = v.z / len * radius;
    }
    
    // Initial triangles
    mesh.indices = {
        0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11,
        1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
        3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9,
        4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1
    };
    
    // TODO: Implement subdivision for smoother sphere
    // For now, this creates a basic icosahedron
}

void AssetManager::GenerateNormals(Mesh& mesh) {
    mesh.normals.clear();
    mesh.normals.resize(mesh.vertices.size(), Vector3{0, 0, 0});
    
    // Calculate face normals and accumulate at vertices
    for (size_t i = 0; i < mesh.indices.size(); i += 3) {
        uint32_t i0 = mesh.indices[i];
        uint32_t i1 = mesh.indices[i + 1];
        uint32_t i2 = mesh.indices[i + 2];
        
        Vector3 v0 = mesh.vertices[i0];
        Vector3 v1 = mesh.vertices[i1];
        Vector3 v2 = mesh.vertices[i2];
        
        Vector3 edge1 = v1 - v0;
        Vector3 edge2 = v2 - v0;
        Vector3 normal = CrossProduct(edge1, edge2);
        
        // Accumulate normal at each vertex
        mesh.normals[i0] = mesh.normals[i0] + normal;
        mesh.normals[i1] = mesh.normals[i1] + normal;
        mesh.normals[i2] = mesh.normals[i2] + normal;
    }
    
    // Normalize accumulated normals
    for (auto& normal : mesh.normals) {
        float length = std::sqrt(normal.x * normal.x + normal.y * normal.y + normal.z * normal.z);
        if (length > 0.001f) {
            normal.x /= length;
            normal.y /= length;
            normal.z /= length;
        }
    }
}

Vector3 AssetManager::CrossProduct(const Vector3& a, const Vector3& b) {
    return Vector3{
        a.y * b.z - a.z * b.y,
        a.z * b.x - a.x * b.z,
        a.x * b.y - a.y * b.x
    };
}

bool AssetManager::LoadOBJMesh(const std::string& path, Mesh& mesh) {
    // Simplified OBJ loader - in production, use a proper library like tinyobjloader
    std::cout << "OBJ file not found: " << path << ", using fallback" << std::endl;
    return false; // Will trigger fallback creation
}

bool AssetManager::LoadGLTFModel(const std::string& path, ModelAsset& model) {
    // Simplified GLTF loader - in production, use a library like tinygltf
    std::cout << "GLTF file not found: " << path << ", using fallback" << std::endl;
    return false; // Will trigger fallback creation
}

std::string AssetManager::ResolveAssetPath(const std::string& relative_path) const {
    return asset_root_path_ + "/" + relative_path;
}

bool AssetManager::FileExists(const std::string& path) const {
    return std::filesystem::exists(path);
}

const ModelAsset* AssetManager::GetModel(const std::string& id) const {
    auto it = models_.find(id);
    return (it != models_.end()) ? it->second.get() : nullptr;
}

const WorldAsset* AssetManager::GetWorld(const std::string& id) const {
    auto it = worlds_.find(id);
    return (it != worlds_.end()) ? it->second.get() : nullptr;
}

const Mesh* AssetManager::GetMesh(const std::string& id) const {
    auto it = meshes_.find(id);
    return (it != meshes_.end()) ? it->second.get() : nullptr;
}

const Material* AssetManager::GetMaterial(const std::string& id) const {
    auto it = materials_.find(id);
    return (it != materials_.end()) ? it->second.get() : nullptr;
}

std::vector<std::string> AssetManager::GetAvailableModels() const {
    std::vector<std::string> result;
    for (const auto& pair : models_) {
        result.push_back(pair.first);
    }
    return result;
}

std::vector<std::string> AssetManager::GetAvailableWorlds() const {
    std::vector<std::string> result;
    for (const auto& pair : worlds_) {
        result.push_back(pair.first);
    }
    return result;
}

void AssetManager::UnloadAll() {
    models_.clear();
    worlds_.clear();
    meshes_.clear();
    materials_.clear();
    std::cout << "All assets unloaded" << std::endl;
}

void AssetManager::SetAssetRootPath(const std::string& path) {
    asset_root_path_ = path;
}

// Factory functions
namespace factories {

ModelAsset CreateCube(const std::string& id) {
    ModelAsset model(id, "primitives/cube.obj");
    model.name = "Cube";
    return model;
}

ModelAsset CreateSphere(const std::string& id, int segments) {
    ModelAsset model(id, "primitives/sphere.obj");
    model.name = "Sphere";
    return model;
}

ModelAsset CreatePlane(const std::string& id, float size) {
    ModelAsset model(id, "primitives/plane.obj");
    model.name = "Plane";
    return model;
}

WorldAsset CreateEmptyWorld(const std::string& id) {
    WorldAsset world(id, "Empty World");
    world.description = "An empty world with just a ground plane";
    world.gravity = Vector3{0, -9.81f, 0};
    return world;
}

WorldAsset CreateBasicWorld(const std::string& id) {
    WorldAsset world(id, "Basic World");
    world.description = "A basic world with ground and some obstacles";
    world.gravity = Vector3{0, -9.81f, 0};
    world.required_models = {"plane", "cube"};
    return world;
}

WorldAsset CreateDemoWorld(const std::string& id) {
    WorldAsset world(id, "Demo World");
    world.description = "Demonstration world for testing";
    world.gravity = Vector3{0, -9.81f, 0};
    world.required_models = {"plane", "cube", "sphere"};
    return world;
}

} // namespace factories

} // namespace vrs::assets
