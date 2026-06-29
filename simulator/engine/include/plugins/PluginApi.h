#pragma once

#include <string>
#include "physics/PhysicsInterface.h"
#include <memory>

extern "C" {
    typedef void* PluginHandle;

    struct PluginInfo {
        const char* name;
        const char* version;
        const char* kind; // "physics", "sensor", "controller"
    };

    struct EngineContext {
        // Opaque pointer to engine internals
        void* engine_ptr;
        
        // Logging function
        void (*log)(const char* level, const char* message);
        
        // Memory allocation functions (for sandbox safety)
        void* (*allocate)(size_t size);
        void (*deallocate)(void* ptr);
    };

    // Core plugin API - must be implemented by all plugins
    PluginInfo GetInfo();
    PluginHandle Create(EngineContext* ctx);
    void Destroy(PluginHandle handle);
}

namespace vrs::plugins {

// C++ wrapper for physics plugins
class PhysicsPlugin {
public:
    virtual ~PhysicsPlugin() = default;
    virtual std::unique_ptr<IPhysics> CreatePhysics() = 0;
    virtual const char* GetName() const = 0;
    virtual const char* GetVersion() const = 0;
};

// Plugin loader class
class PluginLoader {
public:
    static std::unique_ptr<PhysicsPlugin> LoadPhysicsPlugin(const std::string& path);
    static void UnloadPlugin(void* handle);
    
private:
    static void* LoadLibrary(const std::string& path);
    static void* GetSymbol(void* handle, const std::string& symbol);
};

} // namespace vrs::plugins
