#include "plugins/PluginApi.h"
#ifdef _WIN32
#include <windows.h>
#else
#include <dlfcn.h>
#endif
#include <iostream>

namespace vrs::plugins {

std::unique_ptr<PhysicsPlugin> PluginLoader::LoadPhysicsPlugin(const std::string& path) {
    void* handle = LoadLibrary(path);
    if (!handle) {
        std::cerr << "Failed to load plugin: " << path << std::endl;
        return nullptr;
    }
    
    // For now, return nullptr - this would be implemented with actual plugin loading
    return nullptr;
}

void PluginLoader::UnloadPlugin(void* handle) {
    if (handle) {
        dlclose(handle);
    }
}

void* PluginLoader::LoadLibrary(const std::string& path) {
    return dlopen(path.c_str(), RTLD_LAZY);
}

void* PluginLoader::GetSymbol(void* handle, const std::string& symbol) {
    return dlsym(handle, symbol.c_str());
}

} // namespace vrs::plugins
