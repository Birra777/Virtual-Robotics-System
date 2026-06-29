#pragma once

#include <string>
#include <unordered_map>
#include <memory>
#include <vector>
#include "physics/PhysicsInterface.h"

namespace vrs::assets {

struct Mesh {
    std::string id;
    std::string path;
    std::vector<Vector3> vertices;
    std::vector<uint32_t> indices;
    std::vector<Vector3> normals;
    std::vector<float> uvs; // UV coordinates
    bool loaded = false;
    
    Mesh() = default;
    Mesh(const std::string& mesh_id, const std::string& file_path) 
        : id(mesh_id), path(file_path) {}
};

struct Material {
    std::string id;
    Vector3 albedo{1.0f, 1.0f, 1.0f};    // Base color
    float roughness = 0.5f;
    float metalness = 0.0f;
    float emission = 0.0f;
    std::string diffuse_texture;
    std::string normal_texture;
    std::string roughness_texture;
    
    Material() = default;
    Material(const std::string& mat_id) : id(mat_id) {}
};

struct ModelAsset {
    std::string id;
    std::string name;
    std::string path;
    std::vector<std::string> mesh_ids;
    std::vector<std::string> material_ids;
    Vector3 bounding_box_min{0, 0, 0};
    Vector3 bounding_box_max{0, 0, 0};
    bool loaded = false;
    
    ModelAsset() = default;
    ModelAsset(const std::string& asset_id, const std::string& file_path) 
        : id(asset_id), path(file_path) {}
};

struct WorldAsset {
    std::string id;
    std::string name;
    std::string description;
    Vector3 gravity{0, -9.81f, 0};
    std::vector<std::string> required_models;
    std::string environment_map; // For lighting
    bool loaded = false;
    
    WorldAsset() = default;
    WorldAsset(const std::string& world_id, const std::string& world_name) 
        : id(world_id), name(world_name) {}
};

class AssetManager {
public:
    AssetManager();
    ~AssetManager();

    // Asset registration
    bool RegisterModel(const std::string& id, const std::string& path);
    bool RegisterWorld(const std::string& id, const std::string& path);
    bool RegisterMaterial(const std::string& id, const Material& material);

    // Asset loading
    bool LoadModel(const std::string& id);
    bool LoadWorld(const std::string& id);
    bool LoadMesh(const std::string& id);
    
    // Asset access
    const ModelAsset* GetModel(const std::string& id) const;
    const WorldAsset* GetWorld(const std::string& id) const;
    const Mesh* GetMesh(const std::string& id) const;
    const Material* GetMaterial(const std::string& id) const;
    
    // Asset queries
    std::vector<std::string> GetAvailableModels() const;
    std::vector<std::string> GetAvailableWorlds() const;
    bool IsModelLoaded(const std::string& id) const;
    bool IsWorldLoaded(const std::string& id) const;
    
    // Asset management
    bool UnloadModel(const std::string& id);
    bool UnloadWorld(const std::string& id);
    void UnloadAll();
    
    // Content validation
    bool ValidateModelFile(const std::string& path) const;
    bool ValidateWorldFile(const std::string& path) const;
    
    // Asset paths
    void SetAssetRootPath(const std::string& path);
    std::string GetAssetRootPath() const { return asset_root_path_; }

private:
    // File format loaders
    bool LoadOBJMesh(const std::string& path, Mesh& mesh);
    bool LoadGLTFModel(const std::string& path, ModelAsset& model);
    bool LoadWorldJSON(const std::string& path, WorldAsset& world);
    
    // Helper methods
    std::string ResolveAssetPath(const std::string& relative_path) const;
    bool FileExists(const std::string& path) const;
    Vector3 CalculateBoundingBox(const Mesh& mesh, Vector3& min, Vector3& max) const;
    
    // Primitive creation
    std::unique_ptr<Mesh> CreateFallbackMesh(const std::string& id);
    void CreateIcosphere(Mesh& mesh, float radius, int subdivisions);
    void GenerateNormals(Mesh& mesh);
    Vector3 CrossProduct(const Vector3& a, const Vector3& b);
    
    // Asset storage
    std::unordered_map<std::string, std::unique_ptr<ModelAsset>> models_;
    std::unordered_map<std::string, std::unique_ptr<WorldAsset>> worlds_;
    std::unordered_map<std::string, std::unique_ptr<Mesh>> meshes_;
    std::unordered_map<std::string, std::unique_ptr<Material>> materials_;
    
    std::string asset_root_path_;
    bool initialized_ = false;
};

// Factory functions for common assets
namespace factories {
    ModelAsset CreateCube(const std::string& id = "cube");
    ModelAsset CreateSphere(const std::string& id = "sphere", int segments = 16);
    ModelAsset CreatePlane(const std::string& id = "plane", float size = 10.0f);
    ModelAsset CreateCylinder(const std::string& id = "cylinder", float radius = 1.0f, float height = 2.0f);
    
    WorldAsset CreateEmptyWorld(const std::string& id = "empty_world");
    WorldAsset CreateBasicWorld(const std::string& id = "basic_world");
    WorldAsset CreateDemoWorld(const std::string& id = "demo_world");
}

} // namespace vrs::assets
